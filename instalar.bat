@echo off
setlocal EnableExtensions
title PiPJ - instalar programa de apoyo
set "RAIZ=%~dp0"
set "HOSTDIR=%RAIZ%host"
set "NOMBRE=com.jiahao.pipj"
set "MANIF=%HOSTDIR%\%NOMBRE%.json"

echo.
echo  PiPJ - programa de apoyo (atajos globales y esconder la ventana)
echo  -----------------------------------------------------------------
echo.

rem --- 1. Localizar Python 3 (python.exe, no pythonw: necesita stdin/stdout)
set "PY="
if exist "%LOCALAPPDATA%\Python\bin\python.exe" set "PY=%LOCALAPPDATA%\Python\bin\python.exe"
if not defined PY for /f "delims=" %%i in ('py -3 -c "import sys;print(sys.executable)" 2^>nul') do set "PY=%%i"
if not defined PY for /f "delims=" %%i in ('where python.exe 2^>nul ^| findstr /v /i "WindowsApps"') do if not defined PY set "PY=%%i"
if not defined PY goto :sinpython
"%PY%" -c "import sys; sys.exit(0 if sys.version_info >= (3, 8) else 1)" >nul 2>&1 || goto :sinpython
echo  Python: %PY%

rem --- 2. Lanzador que usara el navegador
> "%HOSTDIR%\pipj_host.bat" echo @echo off
>>"%HOSTDIR%\pipj_host.bat" echo "%PY%" -u "%%~dp0pipj_host.py" %%*
echo  Lanzador: %HOSTDIR%\pipj_host.bat

rem --- 3. Registro en los navegadores (solo usuario actual, sin admin)
echo.
for %%K in ("BraveSoftware\Brave-Browser" "Google\Chrome" "Microsoft\Edge" "Chromium") do (
  reg add "HKCU\Software\%%~K\NativeMessagingHosts\%NOMBRE%" /ve /t REG_SZ /d "%MANIF%" /f >nul && echo  Registrado en %%~K
)

echo.
echo  Listo. Pasos que faltan:
echo   1. Abre brave://extensions (o chrome://extensions) y activa "Modo desarrollador".
echo   2. "Cargar descomprimida" y elige: %RAIZ%extension
echo      (si ya estaba cargada, pulsa el boton de recargar de PiPJ).
echo   3. En las opciones de PiPJ debe salir "Conectado".
echo.
echo  Importante: no muevas esta carpeta. Si la mueves, vuelve a ejecutar instalar.bat.
echo.
pause
exit /b 0

:sinpython
echo  [ERROR] No encuentro Python 3.8 o superior.
echo  Instala Python o edita este archivo y pon la ruta en la linea: set "PY=..."
echo.
pause
exit /b 1
