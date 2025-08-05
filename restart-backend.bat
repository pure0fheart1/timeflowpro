@echo off
echo Stopping existing backend server...
taskkill /F /IM node.exe 2>nul
timeout /t 2 /nobreak > nul

echo Starting updated backend server...
cd server
start "Flow Timer Backend" cmd /k "node memory-server.js"

echo.
echo Backend restarted with updated CORS settings!
echo Opening frontend at http://localhost:3001
timeout /t 3 /nobreak > nul

start http://localhost:3001

echo.
echo ✅ Try signup/login again - CORS issues should be fixed!
pause