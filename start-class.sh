#!/bin/bash
set -e
cd "$(dirname "$0")"
mkdir -p logs

if ! curl -s -m 2 http://localhost:2567/health >/dev/null 2>&1; then
    echo "启动游戏服务器..."
    nohup node index.js >> logs/server.log 2>&1 &
    sleep 2
fi

if pgrep -f "cloudflared tunnel --url http://localhost:2567" >/dev/null 2>&1; then
    echo "公网隧道已在运行"
else
    echo "启动公网隧道..."
    rm -f logs/tunnel.log
    nohup cloudflared tunnel --url http://localhost:2567 --no-autoupdate > logs/tunnel.log 2>&1 &
    for i in $(seq 1 20); do
        sleep 2
        if grep -q 'trycloudflare.com' logs/tunnel.log 2>/dev/null; then break; fi
    done
fi

URL=$(grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' logs/tunnel.log 2>/dev/null | head -1)
if [ -z "$URL" ]; then
    echo "隧道启动失败，请查看 logs/tunnel.log"
    exit 1
fi

echo ""
echo "=================================================="
echo " 万象境联机课堂已就绪"
echo " 本地地址: http://localhost:2567"
echo " 公网地址: wss://${URL#https://}"
echo " 健康检查: $URL/health"
echo "=================================================="
echo "游戏内：点击右下角「联机」→ 老师创建课堂 / 学生输入房间码"
echo "注意：本窗口与电脑需保持运行；合盖休眠会断开公网隧道"
