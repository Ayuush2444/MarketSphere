param([switch]$SkipBrowser)
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$reports = (New-Item -ItemType Directory -Force evidence/test-reports).FullName
$env:PLAYWRIGHT_BROWSERS_PATH = (New-Item -ItemType Directory -Force .cache/playwright).FullName
$env:TEMP = (New-Item -ItemType Directory -Force .cache/temp).FullName
$env:TMP = $env:TEMP
$env:NEXT_TELEMETRY_DISABLED = '1'
function Assert-Success($name) { if ($LASTEXITCODE) { throw "$name failed. See evidence/test-reports." } }
npm.cmd run lint | Tee-Object (Join-Path $reports 'lint.txt')
Assert-Success 'Lint'
npm.cmd run build | Tee-Object (Join-Path $reports 'build.txt')
Assert-Success 'Build and TypeScript'
npm.cmd run test -w apps/web | Tee-Object (Join-Path $reports 'web.txt')
Assert-Success 'React checks'
Push-Location apps/api
try {
    & ../../node_modules/.bin/tsx.cmd --env-file=../../.env ../../node_modules/vitest/vitest.mjs run --reporter=verbose --coverage --coverage.reportsDirectory=../../evidence/test-reports/api-coverage | Tee-Object (Join-Path $reports 'api.txt')
    Assert-Success 'API checks'
} finally { Pop-Location }
& .venv/Scripts/python.exe -m pytest apps/recommendation-service --junitxml=evidence/test-reports/python.xml | Tee-Object (Join-Path $reports 'python.txt')
Assert-Success 'Python checks'
if (!$SkipBrowser) {
    npm.cmd run e2e | Tee-Object (Join-Path $reports 'browser.txt')
    Assert-Success 'Browser checks'
}
