const { Client } = require('colyseus.js');

const url = process.env.WZ_SERVER || 'ws://localhost:2567';
const wait = (ms) => new Promise((res) => setTimeout(res, ms));

(async () => {
    const teacherClient = new Client(url);
    const room = await teacherClient.create('world', { name: '评测老师', role: 'teacher', avatarId: 'minimal_human' });
    const studentClient = new Client(url);
    const student = await studentClient.joinById(room.id, { name: '评测学生', role: 'student', avatarId: 'panda' });
    await wait(300);

    let readResult = null;
    student.onMessage('task:read:result', (m) => { readResult = m; });
    let strokeResult = null;
    student.onMessage('task:stroke:result', (m) => { strokeResult = m; });

    room.send('task:publish', { type: 'read', title: '朗读评测', description: '请朗读句子', prompt: '你好欢迎来到万象境' });
    await wait(300);
    student.send('task:answer', { answer: '你好欢迎来到万象境' });
    await wait(400);
    console.log('READ_EXACT score=' + (readResult && readResult.score) + ' pass=' + (readResult && readResult.pass) + ' done=' + (room.state.task.status === 'done'));
    console.log('READ_PINYIN target=' + (readResult && readResult.targetPinyin));

    room.send('task:publish', { type: 'read', title: '朗读评测2', description: '请朗读词语', prompt: '长安城' });
    await wait(300);
    student.send('task:answer', { answer: '长按城' });
    await wait(400);
    console.log('READ_PARTIAL score=' + (readResult && readResult.score) + ' pass=' + (readResult && readResult.pass));

    room.send('task:publish', { type: 'stroke', title: '笔顺检查', description: '请按正确笔顺书写', prompt: '永' });
    await wait(300);
    student.send('task:answer', { answer: 'stroke-done' });
    await wait(400);
    console.log('STROKE pass=' + (strokeResult && strokeResult.pass) + ' done=' + (room.state.task.status === 'done'));

    const pass = readResult !== null && strokeResult !== null;
    const exactOk = readResult && readResult.score === 100;
    console.log('FEATURE_TEST_OK ' + (pass && exactOk));

    student.leave();
    room.leave();
    process.exit(pass && exactOk ? 0 : 1);
})().catch((err) => {
    console.error('TEST_ERR ' + err.message);
    process.exit(2);
});
