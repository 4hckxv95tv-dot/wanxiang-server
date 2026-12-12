const { Client } = require('colyseus.js');

const url = process.env.WZ_SERVER || 'ws://localhost:2567';

(async () => {
    const c = new Client(url);
    const room = await c.create('world', { name: '自动老师', role: 'teacher', avatarId: 'minimal_human' });
    console.log('PUB_ROOM ' + room.id);
    setTimeout(() => {
        room.send('task:publish', {
            type: 'quiz',
            title: '长安知识问答',
            description: '长安是哪个朝代的都城？',
            options: ['汉朝', '唐朝', '宋朝', '明朝'],
            answer: '唐朝'
        });
        console.log('PUB_TASK quiz');
    }, 25000);
    setTimeout(() => {
        room.send('task:answer', { answer: '唐朝' });
        console.log('PUB_ANSWER');
    }, 29000);
    setTimeout(() => {
        room.send('unlock', { portal: 'Portal_02_Dunhuang' });
        console.log('PUB_UNLOCK');
    }, 33000);
    setTimeout(() => {
        room.send('gather');
        console.log('PUB_GATHER');
    }, 36000);
    setTimeout(() => {
        console.log('PUB_DONE');
        process.exit(0);
    }, 50000);
})().catch((err) => {
    console.error('PUB_ERR ' + err.message);
    process.exit(1);
});
