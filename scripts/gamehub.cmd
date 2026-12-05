@echo off
setlocal
set "NODE_EXE=node"
if exist "%~dp0..\runtime\node.exe" set "NODE_EXE=%~dp0..\runtime\node.exe"
"%NODE_EXE%" "%~dp0gamehub.mjs" %*
set "GAMEHUB_EXIT=%errorlevel%"
if "%GAMEHUB_EXIT%"=="9009" echo Install Node.js 24.11 or newer, or place a compatible node.exe in the runtime folder.
if "%~2"=="" pause
exit /b %GAMEHUB_EXIT%
