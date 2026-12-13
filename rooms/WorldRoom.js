const schema = require('@colyseus/schema');
const { Room, ServerError } = require('colyseus');
const { pinyin } = require('pinyin-pro');

const { Schema, MapSchema, ArraySchema } = schema;

const TASK_TYPES = ['quiz', 'checkin', 'fetch', 'puzzle', 'npc', 'read', 'stroke'];

function levDistance(a, b) {
    const m = a.length;
    const n = b.length;
    if (m === 0) return n;
    if (n === 0) return m;
    const dp = new Array(n + 1);
    for (let j = 0; j <= n; j++) dp[j] = j;
    for (let i = 1; i <= m; i++) {
        let prev = dp[0];
        dp[0] = i;
        for (let j = 1; j <= n; j++) {
            const tmp = dp[j];
            dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
            prev = tmp;
        }
    }
    return dp[n];
}

function scoreReading(target, heard) {
    const clean = (s) => (s || '').replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '');
    const t = clean(target);
    const h = clean(heard);
    if (!t || !h) return { score: 0, targetPinyin: '', heardPinyin: '' };
    const ta = pinyin(t, { toneType: 'symbol', type: 'array' });
    const ha = pinyin(h, { toneType: 'symbol', type: 'array' });
    const pDist = levDistance(ta, ha);
    const pMax = Math.max(ta.length, ha.length);
    const psim = pMax > 0 ? Math.max(0, 1 - pDist / pMax) : 0;
    const tch = Array.from(t);
    const hch = Array.from(h);
    const cDist = levDistance(tch, hch);
    const cMax = Math.max(tch.length, hch.length);
    const csim = cMax > 0 ? Math.max(0, 1 - cDist / cMax) : 0;
    const score = Math.round((psim * 0.7 + csim * 0.3) * 100);
    return { score, targetPinyin: ta.join(' '), heardPinyin: ha.join(' ') };
}

class Player extends Schema {
    constructor() {
        super();
        this.name = '玩家';
        this.role = 'student';
        this.avatarId = 'minimal_human';
        this.x = 0;
        this.y = 1;
        this.z = 8;
        this.ry = 0;
        this.anim = 'idle';
    }
}
schema.defineTypes(Player, {
    name: 'string',
    role: 'string',
    avatarId: 'string',
    x: 'number',
    y: 'number',
    z: 'number',
    ry: 'number',
    anim: 'string'
});

class Task extends Schema {
    constructor() {
        super();
        this.id = '';
        this.type = 'none';
        this.title = '';
        this.description = '';
        this.target = '';
        this.prompt = '';
        this.status = 'none';
        this.options = new ArraySchema();
    }
}
schema.defineTypes(Task, {
    id: 'string',
    type: 'string',
    title: 'string',
    description: 'string',
    target: 'string',
    prompt: 'string',
    status: 'string',
    options: { array: 'string' }
});

class WorldState extends Schema {
    constructor() {
        super();
        this.players = new MapSchema();
        this.unlocked = new MapSchema();
        this.phase = 'lobby';
        this.task = new Task();
        this.completed = 0;
        this.total = 0;
    }
}
schema.defineTypes(WorldState, {
    players: { map: Player },
    unlocked: { map: 'boolean' },
    phase: 'string',
    task: Task,
    completed: 'number',
    total: 'number'
});

class WorldRoom extends Room {
    constructor() {
        super();
        this.maxClients = 20;
        this.teacherSessionId = null;
        this.taskAnswer = '';
        this.completedSet = new Set();
        this.taskSeq = 0;
    }

    onCreate(options) {
        this.setState(new WorldState());
        this.state.unlocked.set('Portal_01_ChangAn', true);

        this.onMessage('state', (client, msg) => {
            const p = this.state.players.get(client.sessionId);
            if (!p || !msg) return;
            const num = (v, d) => (typeof v === 'number' && isFinite(v) ? Math.max(-500, Math.min(500, v)) : d);
            p.x = num(msg.x, p.x);
            p.y = num(msg.y, p.y);
            p.z = num(msg.z, p.z);
            p.ry = num(msg.ry, p.ry);
            if (typeof msg.anim === 'string' && msg.anim.length < 12) p.anim = msg.anim;
            if (typeof msg.avatarId === 'string' && msg.avatarId.length < 32) p.avatarId = msg.avatarId;
        });

        this.onMessage('unlock', (client, msg) => {
            const p = this.state.players.get(client.sessionId);
            if (!p || p.role !== 'teacher' || !msg || typeof msg.portal !== 'string') return;
            const portal = msg.portal.slice(0, 40);
            this.state.unlocked.set(portal, true);
            this.broadcast('toast', { text: '老师解锁了新的场所' });
            this.broadcast('world:unlock', { portal });
        });

        this.onMessage('gather', (client) => {
            const p = this.state.players.get(client.sessionId);
            if (!p || p.role !== 'teacher') return;
            this.state.phase = 'gather';
            this.broadcast('gather', { x: p.x, y: p.y, z: p.z, by: p.name });
        });

        this.onMessage('task:publish', (client, msg) => {
            const p = this.state.players.get(client.sessionId);
            if (!p || p.role !== 'teacher' || !msg) return;
            const type = TASK_TYPES.includes(msg.type) ? msg.type : '';
            if (!type) return;
            const title = String(msg.title || '').slice(0, 40).trim();
            if (!title) return;
            const description = String(msg.description || '').slice(0, 200);
            const target = String(msg.target || '').slice(0, 40);
            const prompt = String(msg.prompt || '').slice(0, 40);
            const options = Array.isArray(msg.options) ? msg.options.slice(0, 4).map((o) => String(o).slice(0, 40)) : [];
            let answer = String(msg.answer === undefined ? '' : msg.answer);
            if ((type === 'read' || type === 'stroke') && !prompt) return;
            if (type === 'read' || type === 'stroke') answer = prompt;
            this.taskSeq += 1;
            this.taskAnswer = answer;
            this.completedSet = new Set();
            const t = this.state.task;
            t.id = 'task_' + this.taskSeq;
            t.type = type;
            t.title = title;
            t.description = description;
            t.target = target;
            t.prompt = prompt;
            t.status = 'active';
            t.options.clear();
            options.forEach((o) => t.options.push(o));
            this.state.phase = 'task';
            this.state.completed = 0;
            this.state.total = this.countStudents();
            this.broadcast('task:new', { id: t.id, type, title, description, target, prompt });
            this.broadcast('task:progress', { completed: 0, total: this.state.total });
            this.broadcast('toast', { text: '老师发布了任务：' + title });
            console.log('TASK_PUBLISH ' + type + ' ' + title);
        });

        this.onMessage('task:answer', (client, msg) => {
            const p = this.state.players.get(client.sessionId);
            const t = this.state.task;
            if (!p || !msg || t.status !== 'active') return;
            if (t.type === 'quiz') {
                const correct = String(msg.answer) === this.taskAnswer;
                client.send('task:result', { correct });
                if (correct) this.markCompleted(client.sessionId);
                return;
            }
            if (t.type === 'read') {
                const result = scoreReading(this.taskAnswer, String(msg.answer || ''));
                const pass = result.score >= 75;
                client.send('task:read:result', {
                    score: result.score,
                    pass,
                    targetPinyin: result.targetPinyin,
                    heardPinyin: result.heardPinyin
                });
                if (pass) this.markCompleted(client.sessionId);
                return;
            }
            if (t.type === 'stroke') {
                client.send('task:stroke:result', { pass: true });
                this.markCompleted(client.sessionId);
                return;
            }
        });

        this.onMessage('task:complete', (client, msg) => {
            const p = this.state.players.get(client.sessionId);
            const t = this.state.task;
            if (!p || t.status !== 'active') return;
            const target = msg && typeof msg.target === 'string' ? msg.target : '';
            if (t.target && target && target !== t.target) return;
            this.markCompleted(client.sessionId);
        });

        this.onMessage('game', (client, msg) => {
            if (!msg || typeof msg !== 'object') return;
            msg.from = client.sessionId;
            this.broadcast('game', msg);
        });

        this.onMessage('task:clear', (client) => {
            const p = this.state.players.get(client.sessionId);
            if (!p || p.role !== 'teacher') return;
            const t = this.state.task;
            t.id = '';
            t.type = 'none';
            t.title = '';
            t.description = '';
            t.target = '';
            t.prompt = '';
            t.status = 'none';
            t.options.clear();
            this.state.phase = 'free';
            this.state.completed = 0;
            this.state.total = 0;
            this.completedSet = new Set();
            this.broadcast('task:cleared', {});
        });

        console.log('ROOM_CREATED ' + this.roomId);
    }

    countStudents() {
        let n = 0;
        this.state.players.forEach((p) => {
            if (p.role === 'student') n += 1;
        });
        return n;
    }

    markCompleted(sessionId) {
        if (this.completedSet.has(sessionId)) return;
        this.completedSet.add(sessionId);
        this.state.completed = this.completedSet.size;
        this.broadcast('task:progress', { completed: this.state.completed, total: this.state.total });
        if (this.state.total > 0 && this.completedSet.size >= this.state.total) {
            this.state.task.status = 'done';
            this.broadcast('task:done', { title: this.state.task.title });
        }
    }

    onAuth(client, options) {
        const name = (options && typeof options.name === 'string' ? options.name : '').slice(0, 12).trim() || '玩家';
        const role = options && options.role === 'teacher' ? 'teacher' : 'student';
        const avatarId = (options && typeof options.avatarId === 'string' ? options.avatarId : 'minimal_human').slice(0, 32);
        if (role === 'teacher' && this.teacherSessionId) {
            throw new ServerError(401, '该房间已有老师');
        }
        return { name, role, avatarId };
    }

    onJoin(client, options) {
        if (options.role === 'teacher') this.teacherSessionId = client.sessionId;
        const p = new Player();
        p.name = options.name;
        p.role = options.role;
        p.avatarId = options.avatarId;
        this.state.players.set(client.sessionId, p);
        this.state.total = this.countStudents();
        console.log('JOIN ' + client.sessionId + ' ' + options.name + ' ' + options.role + ' room=' + this.roomId + ' count=' + this.state.players.size);
        this.broadcast('notice', { text: options.name + ' 加入了万象境' });
    }

    onLeave(client) {
        if (this.teacherSessionId === client.sessionId) this.teacherSessionId = null;
        this.completedSet.delete(client.sessionId);
        this.state.players.delete(client.sessionId);
        this.state.total = this.countStudents();
        this.state.completed = this.completedSet.size;
        console.log('LEAVE ' + client.sessionId + ' count=' + this.state.players.size);
    }
}

module.exports = { WorldRoom };
