const { Client } = require('colyseus.js');

const url = process.env.WZ_SERVER || 'ws://localhost:2567';
const TOTAL = 20;

(async () => {
    const host = new Client(url);
    const room = await host.create('world', { name: '容量测试-老师', role: 'teacher', avatarId: 'minimal_human' });
    console.log('ROOM ' + room.id);
    const clients = [];
    for (let i = 1; i < TOTAL; i++) {
        const c = new Client(url);
        const r = await c.joinById(room.id, { name: '学生' + i, role: 'student', avatarId: 'panda' });
        clients.push({ c, r });
    }
    await new Promise((res) => setTimeout(res, 600));
    const count = room.state.players.size;
    console.log('JOINED ' + count + ' / ' + TOTAL);

    let rejected = false;
    try {
        const extra = new Client(url);
        await extra.joinById(room.id, { name: '超额学生', role: 'student', avatarId: 'panda' });
    } catch (err) {
        rejected = true;
        console.log('EXTRA_REJECTED ' + err.message);
    }
    console.log('CAPACITY_OK ' + (count === TOTAL && rejected));
    clients.forEach((x) => x.r.leave());
    room.leave();
    process.exit(0);
})().catch((err) => {
    console.error('TEST_ERR ' + err.message);
    process.exit(1);
});
