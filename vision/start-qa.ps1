$ErrorActionPreference = 'Stop'
do {
    $answer = Read-Host 'Private QA only. All testers 18+, permitted photos, Free Tier project with billing OFF. Type YES to confirm or NO to cancel'
    $answer = $answer.Trim()
    if ($answer -eq 'NO') { return }
    if ($answer -ne 'YES') { Write-Warning 'Please type YES or NO.' }
} until ($answer -eq 'YES')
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
