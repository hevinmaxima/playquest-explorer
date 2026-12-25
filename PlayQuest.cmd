@echo off
title PlayQuest Explorer
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo PlayQuest needs Node.js. Install it from https://nodejs.org and try again.
  pause
  exit /b 1
)
node scripts\launch.mjs
if errorlevel 1 pause
