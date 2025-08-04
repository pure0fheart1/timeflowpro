@echo off
echo.
echo ========================================
echo 🚀 Flow Timer Pro - Quick Deploy Guide
echo ========================================
echo.
echo Your project is ready at: %cd%
echo.
echo 🌐 FASTEST DEPLOYMENT OPTIONS:
echo.
echo 1️⃣  NETLIFY (Recommended - 30 seconds!)
echo    • Opening Netlify Drop...
echo    • Drag your entire project folder
echo    • Get instant live URL!
echo.
echo 2️⃣  VERCEL (Alternative)
echo    • Opening Vercel...  
echo    • Upload project folder
echo    • Auto-deploy
echo.
echo 3️⃣  GITHUB PAGES (Free Forever)
echo    • Opening GitHub...
echo    • Create new repository
echo    • Upload files and enable Pages
echo.
echo Opening deployment sites...
start "" "https://app.netlify.com/drop"
start "" "https://vercel.com/new"
start "" "https://github.com/new"
echo.
echo ✨ Your Flow Timer Pro includes:
echo    • Beautiful glassmorphism design
echo    • PWA support (installable as app)
echo    • Offline capability
echo    • Advanced analytics
echo    • Multiple productivity profiles
echo.
echo 📁 Opening project folder...
explorer.exe "%cd%"
echo.
echo 🎉 Ready to deploy! Choose your preferred platform above.
echo.
pause