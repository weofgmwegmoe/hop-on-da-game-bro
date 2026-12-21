@echo off
cd /d "%~dp0"
echo Downloads the 542 MB Steam metadata CSV from Kaggle once. Requires Python 3.11+.
python tools\import-descriptions.py
if errorlevel 1 (
 echo Import failed. Existing catalog data remains available.
) else (
 echo Import complete. Restart the local app.
)
pause
