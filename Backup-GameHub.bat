@echo off
call "%~dp0scripts\gamehub.cmd" backup %*
exit /b %errorlevel%
