@echo off
setlocal DisableDelayedExpansion
title ProjectPassport
set "PASSPORT_PAGE=%~dp0ProjectPassport.html"
if not exist "%PASSPORT_PAGE%" (
    echo ERROR: Extract the complete ProjectPassport ZIP before launching.
    pause
    exit /b 2
)
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -Command "$ErrorActionPreference='Stop'; $page=$env:PASSPORT_PAGE; $uri=([Uri]$page).AbsoluteUri; $c=@(); foreach($base in @(${env:ProgramFiles(x86)},$env:ProgramFiles,$env:LOCALAPPDATA)){if($base){$c+=Join-Path $base 'Microsoft\Edge\Application\msedge.exe';$c+=Join-Path $base 'Google\Chrome\Application\chrome.exe'}}; $browser=$c | Where-Object {Test-Path -LiteralPath $_ -PathType Leaf} | Select-Object -First 1; if($browser){Start-Process -FilePath $browser -ArgumentList ('--app='+$uri)}else{Start-Process -FilePath $page}"
if errorlevel 1 (
    echo App-window launch unavailable. Open ProjectPassport.html directly in Edge or Chrome.
    pause
    exit /b 1
)
exit /b 0
