@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0" || goto missing
set "STEAM_API_KEY="
set "GEMINI_API_KEY="
set "GEMINI_TESTERS="
set "HOP_SHARE_ASK="
set "NODE_OPTIONS="
if not exist "private-launch.ps1" goto missing
echo Private local mode. Do not share this window. Ctrl+C stops the server.
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -ExecutionPolicy RemoteSigned -File ".\private-launch.ps1"
if errorlevel 1 goto failed
pause
exit /b 0
:missing
echo Extract the complete build before starting private mode.
:failed
echo Check Windows PowerShell policy and Node 24. Use Start-Local.cmd for keyless play.
pause
exit /b 1
