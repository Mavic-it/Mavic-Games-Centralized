$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
if (-not (Test-Path -LiteralPath '.env')) { throw 'Copy .env.example to .env and configure PostgreSQL first.' }
if (-not (Test-Path -LiteralPath 'apps/web/dist/index.html')) { & bun run build; if ($LASTEXITCODE -ne 0) { throw 'Build failed.' } }
$gamehubNode = (Get-Command node.exe).Source
$gamehubServer = Start-Process -FilePath $gamehubNode -ArgumentList '--env-file=.env','apps/api/dist/index.js' -WorkingDirectory (Get-Location).Path -WindowStyle Hidden -PassThru
try {
  $gamehubPort = 4000
  Get-Content -LiteralPath '.env' | ForEach-Object { if ($_ -match '^PORT=(\d+)$') { $gamehubPort = [int]$Matches[1] } }
  $gamehubUrl = "http://localhost:$gamehubPort"
  for ($gamehubAttempt = 0; $gamehubAttempt -lt 30; $gamehubAttempt++) {
    try { $null = Invoke-WebRequest -UseBasicParsing -Uri "$gamehubUrl/api/health"; break } catch { Start-Sleep -Milliseconds 500 }
  }
  Start-Process $gamehubUrl
  Write-Host "GameHub is running at $gamehubUrl (server process $($gamehubServer.Id))."
} catch { if (-not $gamehubServer.HasExited) { Stop-Process -Id $gamehubServer.Id }; throw }
