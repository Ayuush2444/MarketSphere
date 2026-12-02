param([switch]$KeepInfrastructure)
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$lock = '.data/processes.json'
if (Test-Path -LiteralPath $lock) {
    foreach ($entry in (Get-Content -Raw -LiteralPath $lock | ConvertFrom-Json)) {
        $process = Get-Process -Id $entry.id -ErrorAction SilentlyContinue
        if ($process -and $process.StartTime.ToUniversalTime().Ticks.ToString() -eq $entry.started) {
            Stop-Process -Id $entry.id
        }
    }
    Remove-Item -LiteralPath $lock
}
if (!$KeepInfrastructure) {
    docker compose stop
    if ($LASTEXITCODE) { throw 'Docker Compose stop failed.' }
}
