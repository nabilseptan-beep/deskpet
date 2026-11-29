@echo off
rem Starts DeskPet in the background with no console window (Electron directly, not through npm).
start "" "%~dp0node_modules\electron\dist\electron.exe" "%~dp0."
