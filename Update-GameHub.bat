@echo off
call "%~dp0scripts\gamehub.cmd" update %*
exit /b %errorlevel%
