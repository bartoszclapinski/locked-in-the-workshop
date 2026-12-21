@echo off
rem Locked in the Workshop: double-click this file to start the game for the family.
rem The line ends of this file have to be CRLF, see tests/tooling/familyNight.test.ts.
setlocal
chcp 65001 >nul
title Locked in the Workshop
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 goto no_node
node -e "const [a, b] = process.versions.node.split('.').map(Number); process.exit(a > 22 || (a === 22 && b >= 12) ? 0 : 1)"
if errorlevel 1 goto old_node
if not exist "node_modules\.package-lock.json" goto no_modules

rem Without "call" this file would end together with npm. "<nul" avoids a question after Ctrl+C.
call npm run start <nul
if errorlevel 1 goto failed
exit /b 0

:no_node
echo.
echo Brakuje programu Node.js. Zainstaluj go ze strony https://nodejs.org (potrzebny jest internet) i uruchom ten plik jeszcze raz.
echo Node.js is missing. Install it from https://nodejs.org (this needs the internet) and run this file again.
goto wait

:old_node
echo.
echo Ten Node.js jest za stary. Zainstaluj nowszy (co najmniej 22.12) ze strony https://nodejs.org (potrzebny jest internet).
echo This Node.js is too old. Install a newer one (at least 22.12) from https://nodejs.org (this needs the internet).
goto wait

:no_modules
echo.
echo Gra nie jest jeszcze zainstalowana. Otwórz terminal w tym folderze i wpisz: npm install (potrzebny jest internet).
echo The game is not installed yet. Open a terminal in this folder and type: npm install (this needs the internet).
goto wait

:failed
echo.
echo Gra się zatrzymała. Jeśli to nie było celowe, powód jest powyżej.
echo The game has stopped. If you did not mean it, the reason is above.

:wait
echo.
pause
exit /b 1
