@echo off
echo ================================
echo   Backend Configuration Setup
echo ================================
echo.
echo Paste your MongoDB Atlas connection string here:
echo (Example: mongodb+srv://user:pass@cluster0.xxxxx.mongodb.net/flow-timer-pro?retryWrites=true^&w=majority)
echo.
set /p MONGO_URI="MongoDB URI: "

echo.
echo Updating backend configuration...

cd server

echo # Database Configuration (MongoDB Atlas) > .env
echo MONGODB_URI=%MONGO_URI% >> .env
echo. >> .env
echo # JWT Configuration >> .env
echo JWT_SECRET=flow-timer-pro-secret-key-12345-change-in-production >> .env
echo JWT_EXPIRES_IN=24h >> .env
echo. >> .env
echo # Server Configuration >> .env
echo NODE_ENV=development >> .env
echo PORT=3001 >> .env
echo ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000,http://localhost:8080 >> .env
echo. >> .env
echo # Rate Limiting >> .env
echo RATE_LIMIT_WINDOW_MS=900000 >> .env
echo RATE_LIMIT_MAX_REQUESTS=100 >> .env
echo. >> .env
echo # Encryption >> .env
echo CRYPTO_SECRET=flow-timer-crypto-secret-dev-key-67890 >> .env

echo.
echo ✅ Backend configured successfully!
echo.
echo Starting backend server...
npm start

pause