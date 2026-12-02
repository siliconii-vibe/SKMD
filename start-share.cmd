@echo off
rem 번들메이커 공유 시작: 서버 + cloudflared 터널 + docs/server.json 자동 갱신
cd /d "%~dp0"
node share.js
