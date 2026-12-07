@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title ytcutter

rem Usa o node.exe da pasta bin se existir; senao tenta o do sistema.
set "NODE=%~dp0bin\node.exe"
if exist "%NODE%" goto run

where node >nul 2>nul
if errorlevel 1 goto nonode
set "NODE=node"
goto run

:nonode
echo.
echo   Não achei o Node neste computador.
echo.
echo   Copie o node.exe para esta pasta:
echo     %~dp0bin\
echo.
echo   Ou instale o Node em https://nodejs.org e abra este arquivo de novo.
echo.
pause
exit /b 1

:run
"%NODE%" server.js --open
echo.
echo   O ytcutter parou.
pause
