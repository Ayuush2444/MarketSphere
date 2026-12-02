param([switch]$Development)
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$root = (Get-Location).Path
if (!(Test-Path .env)) { throw 'Run scripts/setup.ps1 first.' }
$env:NEXT_TELEMETRY_DISABLED = '1'
$env:TEMP = (New-Item -ItemType Directory -Force .cache/temp).FullName
$env:TMP = $env:TEMP
$logs = (New-Item -ItemType Directory -Force evidence/logs).FullName
$lock = Join-Path $root '.data/processes.json'
if (Test-Path -LiteralPath $lock) {
    foreach ($entry in (Get-Content -Raw -LiteralPath $lock | ConvertFrom-Json)) {
        $prior = Get-Process -Id $entry.id -ErrorAction SilentlyContinue
        if ($prior -and $prior.StartTime.ToUniversalTime().Ticks.ToString() -eq $entry.started) { throw 'MarketSphere services are already running. Run stop.ps1 first.' }
    }
}
docker compose up -d --wait
if ($LASTEXITCODE) { throw 'Local infrastructure failed to start.' }
if (!$Development -and !(Test-Path apps/web/.next/BUILD_ID)) {
    npm.cmd run build
    if ($LASTEXITCODE) { throw 'Build failed.' }
}
$commands = @(
    @{name='api'; exe=(Get-Command node.exe).Source; directory=(Join-Path $root 'apps/api'); args='--env-file=../../.env --import tsx src/server.ts'; health='http://127.0.0.1:4100/ready'},
    @{name='python'; exe=(Join-Path $root '.venv/Scripts/python.exe'); directory=(Join-Path $root 'apps/recommendation-service'); args='-m uvicorn main:app --host 127.0.0.1 --port 8100'; health='http://127.0.0.1:8100/health'},
    @{name='web'; exe=(Get-Command node.exe).Source; directory=(Join-Path $root 'apps/web'); args=('../../node_modules/next/dist/bin/next '+$(if ($Development) {'dev'} else {'start'})+' --hostname 127.0.0.1 --port 4300'); health='http://127.0.0.1:4300/'; marker='MarketSphere'}
)
$started = @()
try {
    foreach ($service in $commands) {
        $process = Start-Process -FilePath $service.exe -ArgumentList $service.args -WorkingDirectory $service.directory -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $logs ($service.name+'.out.log')) -RedirectStandardError (Join-Path $logs ($service.name+'.error.log'))
        $started += @{id=$process.Id;started=$process.StartTime.ToUniversalTime().Ticks.ToString();name=$service.name}
        ConvertTo-Json -InputObject @($started) | Set-Content -Encoding ascii -LiteralPath $lock
        $ready = $false
        for ($attempt=0; $attempt -lt 45 -and !$ready; $attempt++) {
            if ($process.HasExited) { throw "$($service.name) exited. See evidence/logs." }
            try {
                $response = Invoke-WebRequest -UseBasicParsing -Uri $service.health -TimeoutSec 3
                $ready = $response.StatusCode -eq 200 -and (!$service.marker -or $response.Content.Contains($service.marker))
            }
            catch { Start-Sleep -Milliseconds 800 }
        }
        if (!$ready) { throw "$($service.name) did not become healthy." }
        $process.Refresh()
        if ($process.HasExited) { throw "$($service.name) exited. See evidence/logs." }
        Write-Output "$($service.name) ready at $($service.health)"
    }
} catch {
    & (Join-Path $PSScriptRoot 'stop.ps1') -KeepInfrastructure
    throw
}
