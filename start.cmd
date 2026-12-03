@echo off
chcp 65001 >nul
rem SK MD 업무포털 실행 (서버 PC · 윈도우). 앱은 http://127.0.0.1:4310 에만 열린다.
rem   start.cmd           켜기 (처음이면 설치·빌드를 자동으로 한다)
rem   start.cmd rebuild   소스를 새로 받은 뒤 다시 빌드해서 켜기
rem 로그온 때 자동으로 켜려면 README 의 "자동 실행" 을 따른다 (작업 스케줄러).
setlocal
cd /d "%~dp0"
if not exist logs mkdir logs
if not exist node_modules (
  call npm ci || exit /b 1
)
if /i "%~1"=="rebuild" (
  if exist .next rmdir /s /q .next
)
if not exist .next\BUILD_ID (
  call npm run build || exit /b 1
)
echo SK MD 업무포털을 시작합니다: http://127.0.0.1:4310  (끄기: stop.cmd 또는 이 창에서 Ctrl+C)
call npm run start -- -H 127.0.0.1 -p 4310 >> logs\server.log 2>&1
endlocal
