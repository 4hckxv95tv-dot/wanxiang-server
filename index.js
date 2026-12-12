const http = require('http');
const path = require('path');
const express = require('express');
const { Server } = require('colyseus');
const { WebSocketTransport } = require('@colyseus/ws-transport');
const { WorldRoom } = require('./rooms/WorldRoom');

const port = Number(process.env.PORT || 2567);
const app = express();

app.get('/', (req, res) => res.send('万象境服务器运行中'));
app.get('/health', (req, res) => res.json({ ok: true, time: Date.now() }));
app.get('/colyseus.js', (req, res) => {
    res.sendFile(path.join(__dirname, 'node_modules', 'colyseus.js', 'dist', 'colyseus.js'));
});

const httpServer = http.createServer(app);
const gameServer = new Server({
    transport: new WebSocketTransport({ server: httpServer })
});

gameServer.define('world', WorldRoom);

gameServer.listen(port).then(() => {
    console.log('WANXIANG_SERVER_LISTENING ' + port);
});
