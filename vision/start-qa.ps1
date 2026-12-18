$ErrorActionPreference = 'Stop'
$confirm = Read-Host 'Private QA only. All testers 18+, permitted photos, Free Tier project with billing OFF. Type YES to confirm'
if ($confirm -cne 'YES') { return }
. (Join-Path $PSScriptRoot 'key-input.ps1')
$secret = Read-EcoFitGeminiSecret
if ($secret.Length -eq 0) { return }
$priorKey = $env:GEMINI_API_KEY
$priorFlag = $env:ECOFIT_ADULT_QA_FREE_TIER
try {
    $env:GEMINI_API_KEY = [System.Net.NetworkCredential]::new('', $secret).Password
    $env:ECOFIT_ADULT_QA_FREE_TIER = 'yes'
    node (Join-Path $PSScriptRoot 'server.cjs')
} finally {
    $env:GEMINI_API_KEY = $priorKey
    $env:ECOFIT_ADULT_QA_FREE_TIER = $priorFlag
    $secret.Dispose()
}
