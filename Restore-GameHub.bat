@echo off
call "%~dp0scripts\gamehub.cmd" restore %*
exit /b %errorlevel%
