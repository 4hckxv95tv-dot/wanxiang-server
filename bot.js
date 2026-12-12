const { Client } = require('colyseus.js');

const roomId = process.argv[2];
const url = process.env.WZ_SERVER || 'ws://localhost:2567';

if (!roomId) {
    console.error('usage: node bot.js <roomId>');
    process.exit(1);
}

(async () => {
    const client = new Client(url);
    const room = await client.joinById(roomId, { name: '测试机器人', role: 'student', avatarId: 'panda' });
    console.log('BOT_JOINED ' + room.id + ' session=' + room.sessionId);
    let t = 0;
    setInterval(() => {
        t += 0.12;
        room.send('state', { x: Math.cos(t) * 6, y: 1, z: Math.sin(t) * 6 + 6, ry: (-t * 57.3) % 360, anim: 'walk' });
    }, 90);
    room.onLeave(() => {
        console.log('BOT_LEFT');
        process.exit(0);
    });
    setTimeout(() => process.exit(0), 180000);
})().catch((e) => {
    console.error('BOT_ERR ' + e.message);
    process.exit(1);
});
