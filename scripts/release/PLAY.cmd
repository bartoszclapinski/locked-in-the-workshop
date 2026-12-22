@echo off
rem Locked in the Workshop: double-click this file to start the game. Nothing has to be installed.
rem The line ends of this file have to be CRLF, see tests/tooling/release.test.ts.
setlocal
chcp 65001 >nul
title Locked in the Workshop
cd /d "%~dp0"

if not exist "game\node\node.exe" goto not_unpacked
"game\node\node.exe" "game\app\server\main.mjs" --prod
if errorlevel 1 goto failed
exit /b 0

:not_unpacked
echo.
echo Najpierw rozpakuj cały plik ZIP: kliknij go prawym przyciskiem, wybierz „Wyodrębnij wszystkie” i uruchom PLAY.cmd z nowego folderu.
echo Unpack the whole ZIP file first: right-click it, choose "Extract All" and start PLAY.cmd from the new folder.
goto wait

:failed
echo.
echo Gra się zatrzymała. Jeśli to nie było celowe, powód jest powyżej.
echo The game has stopped. If you did not mean it, the reason is above.

:wait
echo.
pause
exit /b 1
