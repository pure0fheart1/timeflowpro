@echo off
echo ================================
echo   Starting Flow Timer Pro
echo ================================
echo.
echo 1. Starting MongoDB Backend Server...
cd server
start cmd /k "echo Backend Server && npm start"
cd ..

echo 2. Opening Flow Timer Pro App...
timeout /t 2 /nobreak >nul
start index.html

echo.
echo ✅ Flow Timer Pro is starting!
echo.
echo Backend: http://localhost:3001/api/health
echo Frontend: Opening in browser...
echo.
pause