const { Client } = require('colyseus.js');

const url = process.env.WZ_SERVER || 'ws://localhost:2567';

function wait(ms) {
    return new Promise((res) => setTimeout(res, ms));
}

(async () => {
    const teacherClient = new Client(url);
    const room = await teacherClient.create('world', { name: '测试老师', role: 'teacher', avatarId: 'minimal_human' });
    console.log('ROOM ' + room.id);

    const studentClient = new Client(url);
    const student = await studentClient.joinById(room.id, { name: '测试学生', role: 'student', avatarId: 'panda' });
    await wait(300);

    let result = null;
    student.onMessage('task:result', (msg) => {
        result = msg;
    });
    let gatherEvent = null;
    student.onMessage('gather', (msg) => {
        gatherEvent = msg;
    });
    let progress = null;
    student.onMessage('task:progress', (msg) => {
        progress = msg;
    });

    room.send('task:publish', { type: 'quiz', title: '长安知识问答', description: '长安是哪个朝代的都城？', options: ['汉朝', '唐朝', '宋朝', '明朝'], answer: '唐朝' });
    await wait(300);
    const taskType = room.state.task.type;
    const optCount = room.state.task.options.length;
    console.log('TASK ' + taskType + ' options=' + optCount + ' total=' + room.state.total);

    student.send('task:answer', { answer: '唐朝' });
    await wait(300);
    console.log('ANSWER correct=' + (result && result.correct) + ' completed=' + room.state.completed);

    room.send('task:publish', { type: 'checkin', title: '抵达长安门', description: '走到长安城牌坊前', target: 'Portal_01_ChangAn' });
    await wait(300);
    student.send('task:complete', { target: 'Portal_01_ChangAn' });
    await wait(300);
    const done = room.state.task.status === 'done';
    console.log('CHECKIN status=' + room.state.task.status);

    room.send('unlock', { portal: 'Portal_02_Dunhuang' });
    await wait(300);
    const unlocked = room.state.unlocked.get('Portal_02_Dunhuang') === true;
    console.log('UNLOCK Dunhuang=' + unlocked);

    room.send('gather');
    await wait(300);
    console.log('GATHER received=' + !!gatherEvent);

    const pass = taskType === 'quiz' && optCount === 4 && result && result.correct === true && room.state.completed === 1 && done && unlocked && !!gatherEvent;
    console.log('TEACHER_FLOW_OK ' + pass);

    student.leave();
    room.leave();
    process.exit(pass ? 0 : 1);
})().catch((err) => {
    console.error('TEST_ERR ' + err.message);
    process.exit(2);
});
