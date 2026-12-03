#!/bin/sh
# SK MD 업무포털 실행 (macOS/Linux). 서버 PC(윈도우)에서는 start.cmd 를 쓴다.
# 앱은 http://127.0.0.1:4310 에만 열린다. 종료: Ctrl+C (백그라운드 실행 시 ./stop.sh)
cd "$(dirname "$0")" || exit 1
mkdir -p logs
[ -d node_modules ] || npm ci || exit 1
# 빌드가 없거나 소스가 더 최근이면 다시 빌드한다
if [ ! -f .next/BUILD_ID ] || [ -n "$(find src public package.json next.config.ts -newer .next/BUILD_ID -type f 2>/dev/null | head -1)" ]; then
  npm run build || exit 1
fi
if [ "$1" = "--background" ]; then
  nohup npm run start -- -H 127.0.0.1 -p 4310 >> logs/server.log 2>&1 &
  echo $! > logs/server.pid
  echo "백그라운드로 시작했습니다: http://127.0.0.1:4310 (종료: ./stop.sh)"
else
  exec npm run start -- -H 127.0.0.1 -p 4310
fi
