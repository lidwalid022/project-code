@echo off
title WriteSpace Note & Co. - Start Docker
echo ============================================================
echo   WriteSpace Note ^& Co. - Starting Docker System
echo ============================================================
echo.
echo   Make sure Docker Desktop is running (green Engine status)
echo.
cd /d "%~dp0"
docker compose up -d --build
if %errorlevel% neq 0 (
  echo.
  echo   [ERROR] Could not start Docker. Please open Docker Desktop first!
  pause
  exit /b 1
)
echo.
echo   [OK] System is running!
echo   - Web App    : http://localhost:3000
echo   - phpMyAdmin : http://localhost:8080
echo.
start "" "http://localhost:3000"
pause
