@echo off
setlocal EnableExtensions
title PiPJ - desinstalar programa de apoyo
set "NOMBRE=com.jiahao.pipj"

echo.
for %%K in ("BraveSoftware\Brave-Browser" "Google\Chrome" "Microsoft\Edge" "Chromium") do (
  reg delete "HKCU\Software\%%~K\NativeMessagingHosts\%NOMBRE%" /f >nul 2>&1 && echo  Quitado de %%~K
)
if exist "%~dp0host\pipj_host.bat" del "%~dp0host\pipj_host.bat"

echo.
echo  Programa de apoyo desinstalado. La extension sigue funcionando sin atajos globales.
echo  Para quitarla del todo, eliminala desde brave://extensions.
echo.
pause
