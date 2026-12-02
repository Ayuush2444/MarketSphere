$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$directory = (New-Item -ItemType Directory -Force evidence/backups).FullName
$filename = 'marketsphere-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.sql'
$destination = Join-Path $directory $filename
if (Test-Path -LiteralPath $destination) { throw 'Backup destination already exists.' }
$env:MARKETSPHERE_BACKUP_DESTINATION = $destination
cmd.exe /d /c 'docker compose exec -T postgres pg_dump --no-owner --no-privileges -U marketsphere -d marketsphere > "%MARKETSPHERE_BACKUP_DESTINATION%.tmp"'
if ($LASTEXITCODE -or (Get-Item -LiteralPath "$destination.tmp").Length -eq 0) { throw 'Database backup failed.' }
Move-Item -LiteralPath "$destination.tmp" -Destination $destination
Write-Output $destination
