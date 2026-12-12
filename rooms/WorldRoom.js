const schema = require('@colyseus/schema');
const { Room, ServerError } = require('colyseus');

const { Schema, MapSchema } = schema;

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

class WorldState extends Schema {
    constructor() {
        super();
        this.players = new MapSchema();
        this.unlocked = new MapSchema();
        this.phase = 'lobby';
    }
}
schema.defineTypes(WorldState, {
    players: { map: Player },
    unlocked: { map: 'boolean' },
    phase: 'string'
});

class WorldRoom extends Room {
    constructor() {
        super();
        this.maxClients = 20;
        this.teacherSessionId = null;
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
            this.state.unlocked.set(msg.portal.slice(0, 40), true);
            this.broadcast('toast', { text: '老师解锁了新的场所' });
        });

        this.onMessage('gather', (client) => {
            const p = this.state.players.get(client.sessionId);
            if (!p || p.role !== 'teacher') return;
            this.state.phase = 'gather';
            this.broadcast('gather', { x: p.x, y: p.y, z: p.z, by: p.name });
        });

        console.log('ROOM_CREATED ' + this.roomId);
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
        console.log('JOIN ' + client.sessionId + ' ' + options.name + ' ' + options.role + ' room=' + this.roomId + ' count=' + this.state.players.size);
        this.broadcast('notice', { text: options.name + ' 加入了万象境' });
    }

    onLeave(client) {
        if (this.teacherSessionId === client.sessionId) this.teacherSessionId = null;
        this.state.players.delete(client.sessionId);
        console.log('LEAVE ' + client.sessionId + ' count=' + this.state.players.size);
    }
}

module.exports = { WorldRoom };
