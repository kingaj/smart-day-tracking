# Removes the Startup entry. Your goals and history live in the browser and are
# not touched.
$Vbs = Join-Path ([Environment]::GetFolderPath('Startup')) 'Discipline.vbs'
if (Test-Path $Vbs) { Remove-Item $Vbs }
Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" |
  Where-Object { $_.CommandLine -like '*server\serve.mjs*' } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
Write-Host "OK Startup entry removed. Your goals and history are safe in the browser."
