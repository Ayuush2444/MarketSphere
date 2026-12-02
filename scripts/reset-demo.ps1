[CmdletBinding(SupportsShouldProcess)]
param()
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
if (!$PSCmdlet.ShouldProcess('MarketSphere synthetic account sessions and customer cart', 'Reset demo browsing state')) { return }
@'
BEGIN;
DELETE FROM carts WHERE user_id IN (SELECT id FROM users WHERE email='customer@marketsphere.test');
DELETE FROM password_resets WHERE user_id IN (SELECT id FROM users WHERE email IN ('customer@marketsphere.test','seller@marketsphere.test','warehouse@marketsphere.test','support@marketsphere.test','admin@marketsphere.test'));
DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE email IN ('customer@marketsphere.test','seller@marketsphere.test','warehouse@marketsphere.test','support@marketsphere.test','admin@marketsphere.test'));
COMMIT;
'@ | docker compose exec -T postgres psql -X -v ON_ERROR_STOP=1 -U marketsphere -d marketsphere
if ($LASTEXITCODE) { throw 'Demo reset failed.' }
