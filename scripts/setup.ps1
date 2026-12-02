param([switch]$SkipDependencies)
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
function Assert-Success { if ($LASTEXITCODE -ne 0) { throw "Command failed with exit code $LASTEXITCODE" } }
if (!(Test-Path -LiteralPath .env)) {
    function New-Secret {
        $bytes = New-Object byte[] 32
        $random = [System.Security.Cryptography.RandomNumberGenerator]::Create()
        try { $random.GetBytes($bytes) } finally { $random.Dispose() }
        return [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
    }
    $password = New-Secret
    (Get-Content -Raw .env.example).Replace('replace-with-local-password', $password).Replace('SESSION_SECRET=replace-with-random-secret', "SESSION_SECRET=$(New-Secret)").Replace('PAYMENT_SECRET=replace-with-random-secret', "PAYMENT_SECRET=$(New-Secret)").Replace('SHIPPING_SECRET=replace-with-random-secret', "SHIPPING_SECRET=$(New-Secret)") | Set-Content -Encoding ascii .env
}
$env:TEMP = (New-Item -ItemType Directory -Force .cache/temp).FullName
$env:TMP = $env:TEMP
if (!$SkipDependencies) {
    if (!(Test-Path .venv/Scripts/python.exe)) { python -m venv .venv; Assert-Success }
    & .venv/Scripts/python.exe -m pip --cache-dir .cache/pip install -r apps/recommendation-service/requirements.txt
    Assert-Success
    npm.cmd ci
    Assert-Success
}
docker compose up -d --wait
Assert-Success
npm.cmd run migrate -w apps/api
Assert-Success
npm.cmd run seed -w apps/api
Assert-Success
