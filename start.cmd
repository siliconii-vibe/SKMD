@echo off
rem 번들메이커 실행 (서버 PC · 윈도우). 앱은 http://127.0.0.1:4310 에만 열린다.
rem 서버 PC 로그온 시 자동 실행에 이 파일을 등록하고, Aside 앱도 시작 프로그램에 등록한다 (README 참고).
cd /d "%~dp0"
if not exist logs mkdir logs
if not exist node_modules call npm ci || exit /b 1
if not exist .next\BUILD_ID call npm run build || exit /b 1
npm run start -- -H 127.0.0.1 -p 4310
