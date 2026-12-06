$ErrorActionPreference = 'Stop'
$workspace = Split-Path -Parent $PSScriptRoot
$databaseDir = Join-Path $env:LOCALAPPDATA 'MeeshoDevMySQL'
if (!(Get-NetTCPConnection -State Listen -LocalPort 3317 -ErrorAction SilentlyContinue)) {
    Start-Process mysqld.exe -ArgumentList ('--no-defaults --datadir="' + $databaseDir + '\data" --port=3317 --bind-address=127.0.0.1 --mysqlx=OFF --log-error="' + $databaseDir + '\server.log"') -WindowStyle Hidden
}
if (!(Get-NetTCPConnection -State Listen -LocalPort 8000 -ErrorAction SilentlyContinue)) {
    Start-Process (Join-Path $workspace '.local\python-official\python.exe') -WorkingDirectory (Join-Path $PSScriptRoot 'backend') -ArgumentList '-m uvicorn server:app --env-file .env --host 127.0.0.1 --port 8000' -WindowStyle Hidden
}
if (!(Get-NetTCPConnection -State Listen -LocalPort 3000 -ErrorAction SilentlyContinue)) {
    Start-Process node.exe -WorkingDirectory (Join-Path $PSScriptRoot 'frontend') -ArgumentList 'node_modules/@craco/craco/dist/bin/craco.js start' -WindowStyle Hidden
}
Write-Host 'Storefront: http://127.0.0.1:3000/    Database health: http://127.0.0.1:8000/api/health'
