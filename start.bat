@echo off
chcp 65001 >nul
start "" chrome "http://localhost:8765/"
node "%~dp0server.js"
pause
