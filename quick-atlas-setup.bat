@echo off
echo ================================
echo   MongoDB Atlas Quick Setup
echo ================================
echo.
echo I'll open Atlas and guide you through each step!
echo.
pause

echo Opening MongoDB Atlas...
start https://www.mongodb.com/atlas/database

echo.
echo ================================
echo   STEP 1: Sign Up
echo ================================
echo 1. Click "Try Free" (green button)
echo 2. Use Google/GitHub login (fastest)
echo    OR enter email and password
echo.
pause

echo.
echo ================================
echo   STEP 2: Create Cluster
echo ================================
echo 1. Choose "M0 FREE" (no cost)
echo 2. Select "AWS" as provider
echo 3. Choose region closest to you
echo 4. Click "Create Deployment"
echo.
pause

echo.
echo ================================
echo   STEP 3: Database User
echo ================================
echo 1. Username: flowtimer-user
echo 2. Click "Autogenerate Secure Password"
echo 3. COPY THE PASSWORD - you'll need it!
echo 4. Click "Create User"
echo.
pause

echo.
echo ================================
echo   STEP 4: Network Access
echo ================================
echo 1. Click "Add My Current IP Address"
echo 2. Click "Finish and Close"
echo.
pause

echo.
echo ================================
echo   STEP 5: Get Connection String
echo ================================
echo 1. Click "Connect" on your cluster
echo 2. Choose "Drivers"
echo 3. Select "Node.js"
echo 4. Copy the connection string
echo 5. Replace ^<password^> with your actual password
echo 6. Add /flow-timer-pro after .net/
echo.
echo Example result:
echo mongodb+srv://flowtimer-user:YOUR_PASSWORD@cluster0.xxxxx.mongodb.net/flow-timer-pro?retryWrites=true^&w=majority
echo.
echo ================================
echo   FINAL STEP
echo ================================
echo Copy your connection string and run:
echo     setup-backend.bat
echo.
pause