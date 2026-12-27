@echo off
cd /d "%~dp0"
echo SkillSwap - Same Wi-Fi access
echo Start MySQL in XAMPP first. Use only a trusted private network.
echo Do not forward the port on your router.
node --version
if errorlevel 1 (
  echo Install Node.js 22 or newer, then try again.
  pause
  exit /b 1
)
call npm install --no-audit --no-fund
if errorlevel 1 goto failed
call npm run setup-local
if errorlevel 1 goto failed
set SKILLSWAP_LAN=1
call npm start
pause
exit /b 0
:failed
echo Setup could not finish. Read the message above and README.txt.
pause
exit /b 1
