# Flow Timer Pro - Deployment Script
# This script helps deploy your Flow Timer Pro to various cloud platforms

Write-Host "🚀 Flow Timer Pro - Deployment Helper" -ForegroundColor Cyan
Write-Host "=======================================" -ForegroundColor Cyan

# Check if Git is available
$gitAvailable = Get-Command git -ErrorAction SilentlyContinue
if (-not $gitAvailable) {
    Write-Host "⚠️  Git not found. Installing Git is recommended for version control." -ForegroundColor Yellow
    Write-Host "   Download from: https://git-scm.com/download/windows" -ForegroundColor Yellow
    Write-Host ""
}

Write-Host "📁 Project files ready in: $PWD" -ForegroundColor Green
Write-Host ""

Write-Host "🌐 DEPLOYMENT OPTIONS:" -ForegroundColor Magenta
Write-Host ""

Write-Host "1️⃣  NETLIFY (Easiest - Drag & Drop)" -ForegroundColor Green
Write-Host "   • Go to: https://app.netlify.com/drop"
Write-Host "   • Drag the entire 'flow-timer-pro' folder"
Write-Host "   • Get instant live URL!"
Write-Host ""

Write-Host "2️⃣  VERCEL (Quick Deploy)" -ForegroundColor Blue
Write-Host "   • Go to: https://vercel.com/new"
Write-Host "   • Upload project folder"
Write-Host "   • Deploy automatically"
Write-Host ""

Write-Host "3️⃣  GITHUB PAGES (Free + Version Control)" -ForegroundColor Purple
Write-Host "   • Create new repo at: https://github.com/new"
Write-Host "   • Upload all files to the repo"
Write-Host "   • Enable Pages in Settings > Pages"
Write-Host ""

Write-Host "4️⃣  SURGE.SH (Command Line)" -ForegroundColor Yellow
Write-Host "   • Install: npm install -g surge"
Write-Host "   • Run: surge"
Write-Host "   • Follow prompts"
Write-Host ""

Write-Host "5️⃣  FIREBASE HOSTING" -ForegroundColor Red
Write-Host "   • Install: npm install -g firebase-tools"
Write-Host "   • Run: firebase login && firebase init hosting && firebase deploy"
Write-Host ""

Write-Host "📱 Your app will be available at the generated URL!" -ForegroundColor Cyan
Write-Host "✨ Features include PWA support, offline capability, and mobile optimization!" -ForegroundColor Green

# Open project folder in explorer
Write-Host ""
Write-Host "📂 Opening project folder..." -ForegroundColor Gray
Start-Process explorer.exe -ArgumentList $PWD

# Offer to open deployment sites
Write-Host ""
$openSites = Read-Host "🌐 Open deployment websites? (y/n)"
if ($openSites -eq 'y' -or $openSites -eq 'Y') {
    Write-Host "Opening deployment sites..." -ForegroundColor Green
    Start-Process "https://app.netlify.com/drop"
    Start-Process "https://vercel.com/new"
    Start-Process "https://github.com/new"
}