#!/bin/sh
# start.sh --background 로 띄운 서버를 끈다
cd "$(dirname "$0")" || exit 1
if [ -f logs/server.pid ]; then
  PID=$(cat logs/server.pid)
  # npm 이 띄운 자식(next)까지 함께 정리한다
  pkill -P "$PID" 2>/dev/null
  kill "$PID" 2>/dev/null && echo "종료했습니다." || echo "이미 꺼져 있습니다."
  rm -f logs/server.pid
fi
lsof -ti tcp:4310 2>/dev/null | xargs kill 2>/dev/null
exit 0
