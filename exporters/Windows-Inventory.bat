@echo off
setlocal DisableDelayedExpansion
title ProjectPassport - Windows inventory
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0Windows-Inventory.ps1"
set "rc=%errorlevel%"
echo.
pause
exit /b %rc%
