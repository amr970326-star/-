@echo off
chcp 65001 >nul
title AVIX MUSIC — Windows Setup
color 0C

echo ========================================================
echo   AVIX MUSIC — ONE WORLD. ENDLESS POSSIBILITIES.
echo   Windows Automated Environment Setup
echo ========================================================
echo.

where python >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Python 3.10+ is not installed or not in PATH.
    echo Download from https://www.python.org/downloads/ and check "Add Python to PATH".
    pause
    exit /b 1
)

python --version
echo.

if not exist ".venv" (
    echo [1/4] Creating virtual environment (.venv)...
    python -m venv .venv
) else (
    echo [1/4] Virtual environment already exists.
)

echo [2/4] Activating virtual environment and upgrading pip...
call .venv\Scripts\activate.bat
python -m pip install --upgrade pip

echo [3/4] Installing required packages from requirements.txt...
pip install -r requirements.txt

if not exist ".env" (
    echo [4/4] Creating .env from .env.example...
    copy .env.example .env >nul
    echo IMPORTANT: Open .env and enter your TELEGRAM_BOT_TOKEN and ADMIN_IDS.
) else (
    echo [4/4] .env file already exists.
)

echo.
echo Setup complete! Run run_windows.bat to start AVIX MUSIC.
pause
