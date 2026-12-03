@echo off
chcp 65001 >nul
rem start.cmd 로 켠 SK MD 업무포털을 끈다 (4310 포트를 쓰는 프로그램을 종료한다).
setlocal enabledelayedexpansion
set FOUND=0
for /f "tokens=5" %%P in ('netstat -ano ^| findstr /r /c:":4310 .*LISTENING"') do (
  set FOUND=1
  taskkill /PID %%P /T /F >nul 2>&1
)
if "!FOUND!"=="1" (echo 종료했습니다.) else (echo 이미 꺼져 있습니다.)
endlocal
