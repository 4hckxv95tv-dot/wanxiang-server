# 万象境 · Colyseus 联机服务器

Node.js 房间服务器，单房间上限 20 人（1 名老师 + 学生），支持位置同步、教师解锁与召集广播。

## 本地运行

```bash
cd server
npm install
npm start
```

默认端口 2567。健康检查：`http://localhost:2567/health`。
客户端库由服务器托管：`http://localhost:2567/colyseus.js`。

PlayCanvas 客户端在「联机」面板中填写服务器地址（本地为 `ws://localhost:2567`）。

## 机器人测试

```bash
node bot.js <房间码>
```

浏览器客户端创建房间后，从控制台日志 `wzRoomId <房间码>` 获取房间码，再用机器人加入验证同步。

## 容量验证

```bash
node loadtest.js
```

会创建 1 个老师 + 19 个学生共 20 人，并验证第 21 人加入被拒绝。

## 免费云部署（Render）

Render 免费 Web Service 支持 WebSocket（免费实例闲置 15 分钟后休眠，课堂开始前访问一次即可唤醒，冷启动约 30–60 秒）。

1. 将本 `server/` 目录推送到 GitHub 仓库（不要包含 `node_modules`）。
2. 打开 https://render.com 注册并选择 **New → Web Service**。
3. 连接你的仓库，设置：
   - Runtime: Node
   - Root Directory: `server`
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Plan: Free
4. 部署完成后得到地址 `https://<名称>.onrender.com`。
5. 把该地址告知客户端：
   - 联机面板里服务器地址填 `wss://<名称>.onrender.com`
   - （可选）在 Editor 里把 `networkManager.serverUrl` 默认值改为同一地址
   - （可选）把项目设置 External Scripts 改为 `https://<名称>.onrender.com/colyseus.js`，摆脱对 CDN 的依赖

## 兑换说明

- 房间码即 Colyseus 房间 ID，老师创建房间后显示在 HUD 与联机按钮上。
- 老师身份由创建房间时的 `role: teacher` 决定，服务端校验「解锁」与「召集」等教师指令。
- `state` 消息包含位置、朝向、动画状态与角色 ID，客户端对远端角色做插值。
