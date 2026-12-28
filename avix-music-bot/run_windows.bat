@echo off
chcp 65001 >nul
title AVIX MUSIC — Telegram Bot Runner
color 07

if not exist ".venv\Scripts\python.exe" (
    echo [WARN] Virtual environment not found. Running setup_windows.bat first...
    call setup_windows.bat
)

if not exist ".env" (
    echo [ERROR] Missing .env file! Copy .env.example to .env and add TELEGRAM_BOT_TOKEN.
    pause
    exit /b 1
)

call .venv\Scripts\activate.bat
echo Starting AVIX MUSIC Telegram Bot...
echo Press Ctrl+C to stop safely.
echo.
python bot.py
pause
