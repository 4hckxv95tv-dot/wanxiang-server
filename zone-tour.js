const { Client } = require('colyseus.js');

const url = process.env.WZ_SERVER || 'ws://localhost:2567';

(async () => {
    const c = new Client(url);
    const room = await c.create('world', { name: '巡游老师', role: 'teacher', avatarId: 'minimal_human' });
    console.log('TOUR_ROOM ' + room.id);
    const places = [
        [130, 1, 205],
        [225, 1, -125],
        [0, 1, -215]
    ];
    let i = 0;
    const tick = () => {
        if (i >= places.length) {
            console.log('TOUR_DONE');
            process.exit(0);
        }
        const p = places[i++];
        room.send('state', { x: p[0], y: p[1], z: p[2], ry: 0, anim: 'idle' });
        setTimeout(() => room.send('gather'), 600);
        setTimeout(tick, 16000);
    };
    setTimeout(tick, 22000);
})().catch((err) => {
    console.error('TOUR_ERR ' + err.message);
    process.exit(1);
});
