@echo off
echo Starting Flow Timer Pro Backend...
echo.

cd server

echo Checking if MongoDB is running...
tasklist /FI "IMAGENAME eq mongod.exe" 2>NUL | find /I /N "mongod.exe">NUL
if "%ERRORLEVEL%"=="0" (
    echo ✅ MongoDB is running
) else (
    echo ❌ MongoDB is not running
    echo Please start MongoDB first or use MongoDB Atlas
    echo.
    echo To start MongoDB locally, run:
    echo   mongod --dbpath C:\data\db
    echo.
    echo Or install and start as service:
    echo   net start MongoDB
    echo.
    pause
    exit /b 1
)

echo.
echo Starting backend server on port 3001...
npm start

pause