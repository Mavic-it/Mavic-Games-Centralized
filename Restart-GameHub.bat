@echo off
call "%~dp0scripts\gamehub.cmd" restart %*
exit /b %errorlevel%
