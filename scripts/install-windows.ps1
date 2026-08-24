# Windows equivalent of scripts/install-macos.sh: builds the app and adds a
# Startup shortcut so the tracker is always served at localhost:5173.
# Nothing is exposed to the network — the server binds to loopback only.
#
# Run from the project folder:
#   powershell -ExecutionPolicy Bypass -File scripts\install-windows.ps1

$ErrorActionPreference = 'Stop'

$Port = if ($env:PORT) { $env:PORT } else { '5173' }
$ProjectDir = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$NodeCmd = Get-Command node -ErrorAction SilentlyContinue

if (-not $NodeCmd) {
  Write-Host "X Node.js not found on PATH. Install Node 20+ from https://nodejs.org and run this again."
  exit 1
}
$NodeExe = $NodeCmd.Source

Write-Host "-> Building the production app..."
Push-Location $ProjectDir
if (-not (Test-Path 'node_modules')) { npm install }
npm run build
Pop-Location

# A .vbs wrapper keeps the server windowless instead of parking a console on screen.
$Startup = [Environment]::GetFolderPath('Startup')
$Vbs = Join-Path $Startup 'Discipline.vbs'
@"
Set shell = CreateObject("WScript.Shell")
shell.CurrentDirectory = "$ProjectDir"
shell.Environment("PROCESS")("PORT") = "$Port"
shell.Run """$NodeExe"" ""$ProjectDir\server\serve.mjs""", 0, False
"@ | Set-Content -Path $Vbs -Encoding ASCII

Write-Host "-> Starting the server..."
$env:PORT = $Port
Start-Process -FilePath $NodeExe `
  -ArgumentList "$ProjectDir\server\serve.mjs" `
  -WorkingDirectory $ProjectDir `
  -WindowStyle Hidden

for ($i = 0; $i -lt 40; $i++) {
  try {
    Invoke-WebRequest -Uri "http://localhost:$Port/" -UseBasicParsing -TimeoutSec 2 | Out-Null
    Write-Host "OK Running at http://localhost:$Port (and it will start again at every login)"
    Start-Process "http://localhost:$Port"
    exit 0
  } catch {
    Start-Sleep -Milliseconds 250
  }
}

Write-Host "X The server did not come up. Try running 'npm run serve' to see the error."
exit 1
