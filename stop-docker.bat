@echo off
title WriteSpace Note & Co. - Stop Docker
echo ============================================================
echo   WriteSpace Note ^& Co. - Stopping Docker System
echo   (Your database data is safely kept inside Docker volume)
echo ============================================================
echo.
cd /d "%~dp0"
docker compose down
echo.
echo   [OK] Stopped cleanly!
pause
