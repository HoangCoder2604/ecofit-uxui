$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$env:WRANGLER_SEND_METRICS = 'false'
$env:WRANGLER_HIDE_BANNER = 'true'
. (Join-Path $PSScriptRoot 'key-input.ps1')
Write-Host 'EcoFit QA - Cloudflare Secrets for ecofit-vision-qa'
Write-Host 'Only approved adults (18+), permitted photos and Gemini Free Tier with billing OFF.'
if ((Read-Host 'Type YES to upload the following settings to Cloudflare').Trim() -ne 'YES') { return }
$secret = Read-EcoFitGeminiSecret
try {
    $settings = @{
        GEMINI_API_KEY = [System.Net.NetworkCredential]::new('', $secret).Password
        ECOFIT_ADULT_QA_FREE_TIER = 'yes'
    }
    $OutputEncoding = [System.Text.UTF8Encoding]::new($false)
    $settings | ConvertTo-Json -Compress | npm.cmd exec --yes --package=wrangler@4.176.0 -- wrangler secret bulk --config wrangler.jsonc
    if ($LASTEXITCODE -ne 0) { throw 'Cloudflare update failed.' }
    Write-Host 'EcoFit QA - Cloudflare secrets updated.' -ForegroundColor Green
} finally {
    $settings = $null
    if ($secret) { $secret.Dispose() }
}
