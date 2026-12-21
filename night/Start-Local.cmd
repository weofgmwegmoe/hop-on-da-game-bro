@echo off
setlocal
cd /d "%~dp0" || goto folder
where node.exe >nul 2>nul || goto missing
where npm.cmd >nul 2>nul || goto missing
node.exe -e "process.exit(Number(process.versions.node.split('.')[0])===24?0:1)" >nul 2>nul || goto missing
if not exist "start-local.mjs" goto folder
node.exe start-local.mjs
if errorlevel 1 goto failed
exit /b 0
:missing
echo Install Node.js 24 LTS including npm from https://nodejs.org/ and reopen Start-Local.cmd.
goto failed
:folder
echo Extract the complete project to a local folder and open night\Start-Local.cmd.
:failed
pause
exit /b 1
