param([switch]$SkipTests)
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
foreach ($path in @('.env','.venv/Scripts/python.exe','node_modules','evidence','apps/api/migrations','compose.yaml')) {
    if (!(Test-Path -LiteralPath $path)) { throw "Missing $path" }
}
docker compose exec -T postgres pg_isready -U marketsphere
if ($LASTEXITCODE) { throw 'PostgreSQL unavailable' }
docker compose exec -T redis redis-cli ping
if ($LASTEXITCODE) { throw 'Redis unavailable' }
foreach ($uri in @('http://127.0.0.1:4100/ready','http://127.0.0.1:8100/health','http://127.0.0.1:4300/')) {
    $response = Invoke-WebRequest -UseBasicParsing -Uri $uri -TimeoutSec 5
    Write-Output "$($response.StatusCode) $uri"
}
if (!$SkipTests) { & (Join-Path $PSScriptRoot 'test.ps1') }
