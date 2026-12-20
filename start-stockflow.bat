@echo off
setlocal
cd /d "%~dp0"

title StockFlow - Multi-Store Inventory Dashboard

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js is not installed or not in PATH.
  echo Please install Node.js from https://nodejs.org/ and try again.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo [ERROR] Failed to install dependencies.
    pause
    exit /b 1
  )
)

echo.
echo Starting StockFlow at http://localhost:3000 ...
echo Demo Owner PIN: 1234
echo Press Ctrl+C to stop the server.
echo.

start "" cmd /c "timeout /t 3 /nobreak >nul && start http://localhost:3000"
call npm run dev

if errorlevel 1 (
  echo.
  echo [ERROR] StockFlow exited with an error.
  pause
)
