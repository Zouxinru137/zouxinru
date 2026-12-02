@echo off
chcp 65001 >nul
title 小鹅视频 AI 视频平台 - 本地服务
cd /d %~dp0backend
echo 正在启动后端服务（端口 8217）...
echo 关闭本窗口即停止服务。
start "" cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:8217/index.html"
npm start
pause
