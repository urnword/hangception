@echo off
chcp 65001 >nul
title rasha
cd /d "c:\Users\User\hangception"
"c:\Users\User\hangception\output\rasha.exe"
set CPPSCHULUNG_CODE=%errorlevel%
echo.
if not "%CPPSCHULUNG_CODE%"=="0" echo Programm beendet mit Code %CPPSCHULUNG_CODE%
pause
exit
