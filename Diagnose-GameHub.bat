@echo off
call "%~dp0scripts\gamehub.cmd" diagnose %*
exit /b %errorlevel%
