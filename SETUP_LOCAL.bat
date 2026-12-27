@echo off
cd /d "%~dp0"
echo USTP SkillSwap - Local MySQL Setup
echo Start MySQL in XAMPP before continuing.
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
echo Open http://127.0.0.1:8888 in your browser.
call npm start
pause
exit /b 0
:failed
echo Setup could not finish. Read the message above and README.txt.
pause
exit /b 1
