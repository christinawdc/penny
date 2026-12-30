@echo off
setlocal
cd /d "%~dp0"
set "FTROOT=%LOCALAPPDATA%\FinTwin2PG"
set "FTPY=%FTROOT%\py31317\tools\python.exe"
if exist "%FTPY%" goto launch
echo First start: downloading private Python for FinTwin. Please stay online.
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; if(-not [Environment]::Is64BitOperatingSystem){throw '64-bit Windows is required'}; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; $r=$env:FTROOT; [IO.Directory]::CreateDirectory($r) | Out-Null; $z=Join-Path $r 'python.zip'; $d=Join-Path $r ('setup-'+[guid]::NewGuid().ToString('N')); (New-Object Net.WebClient).DownloadFile('https://api.nuget.org/v3-flatcontainer/python/3.13.17/python.3.13.17.nupkg',$z); if((Get-FileHash -LiteralPath $z -Algorithm SHA256).Hash -ne 'dce409744b088f94c6e37ba41f8100c384c27e029e843237364c602d30d475e5'){throw 'Python download verification failed'}; Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::ExtractToDirectory($z,$d); [IO.Directory]::Move($d,(Join-Path $r 'py31317')); Remove-Item -LiteralPath $z"
if errorlevel 1 goto failed
:launch
"%FTPY%" -E -s windows_start.py
if not errorlevel 1 exit /b 0
:failed
echo FinTwin could not start. Check the message above and your internet connection, then retry.
pause
exit /b 1
