@echo off
call "%~dp0scripts\gamehub.cmd" stop %*
exit /b %errorlevel%
