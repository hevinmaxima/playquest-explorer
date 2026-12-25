@echo off
title PlayQuest Explorer
cd /d "%~dp0"
if not exist scripts\launch.mjs goto unzip
if exist .node\node.exe set "PATH=%~dp0.node;%PATH%"
call :check
if not errorlevel 1 goto launch
echo.
echo   Getting Node.js, which PlayQuest needs. It stays inside this folder...
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\get-node.ps1
if errorlevel 1 goto nonode
set "PATH=%~dp0.node;%PATH%"
call :check
if errorlevel 1 goto nonode

:launch
node scripts\launch.mjs
if errorlevel 1 pause
exit /b

:check
node -e "process.exit(parseInt(process.versions.node) < 24 ? 1 : 0)" >nul 2>nul
exit /b

:unzip
echo.
echo   Please extract the whole ZIP file first, then open PlayQuest from the extracted folder.
echo.
pause
exit /b 1

:nonode
echo.
echo   Node.js could not be downloaded. Check the internet connection and try again,
echo   or install version 24 or newer from https://nodejs.org
echo.
pause
exit /b 1
