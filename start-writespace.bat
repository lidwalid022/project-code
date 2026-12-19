@echo off
title WriteSpace Note & Co. - Server
echo ============================================================
echo   WriteSpace Note ^& Co. - Starting Backend + MySQL Link
echo ============================================================
echo.
echo   1) Make sure MySQL is started in XAMPP Control Panel
echo   2) Opening http://localhost:3000 in your browser...
echo.
start "" "http://localhost:3000"
cd /d "%~dp0backend"
node server.js
pause
