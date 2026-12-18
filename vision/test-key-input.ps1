$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'key-input.ps1')
function Assert-Key($secret, $expected) {
    if ($secret -isnot [Security.SecureString]) { throw 'Expected SecureString result' }
    try {
        if ([Net.NetworkCredential]::new('', $secret).Password -cne $expected) { throw 'Key normalization mismatch' }
    } finally { $secret.Dispose() }
}
Assert-Key (ConvertTo-EcoFitGeminiSecret -Value "  fixture-key_123`r`n") 'fixture-key_123'
foreach ($bad in @('', '"fixture-key_123"', ('fixture-key_123' + [char]22), "fixture-key`n123")) {
    $rejected = $false
    try { $null = ConvertTo-EcoFitGeminiSecret -Value $bad }
    catch {
        $rejected = $true
        if ($_.Exception.Message.Contains('fixture-key')) { throw 'Input leaked in exception' }
    }
    if (!$rejected) { throw 'Invalid input was accepted' }
}
# Test doubles below prevent any access to the real clipboard or real user input.
function Read-Host {
    param([string]$Prompt, [switch]$AsSecureString)
    if ($script:answerIndex -ge $script:answers.Count) { throw 'Unexpected prompt' }
    $answer = $script:answers[$script:answerIndex]
    $script:answerIndex++
    if ($AsSecureString) { return ConvertTo-SecureString -String $answer -AsPlainText -Force }
    return $answer
}
function Get-Clipboard {
    param([switch]$Raw)
    if (!$Raw) { throw 'Raw clipboard input required' }
    $script:clipboardReads++
    return ' fixture-key_123 '
}
$script:answers = @('C'); $script:answerIndex = 0; $script:clipboardReads = 0
Assert-Key (Read-EcoFitGeminiSecret) 'fixture-key_123'
if ($script:clipboardReads -ne 1) { throw 'Clipboard choice did not read once' }
$script:answers = @('', 'fixture-key_123'); $script:answerIndex = 0; $script:clipboardReads = 0
Assert-Key (Read-EcoFitGeminiSecret) 'fixture-key_123'
if ($script:clipboardReads -ne 0) { throw 'Hidden input must not read clipboard' }
$script:answers = @('', [string][char]22, 'C'); $script:answerIndex = 0; $script:clipboardReads = 0
Assert-Key (Read-EcoFitGeminiSecret) 'fixture-key_123'
if ($script:clipboardReads -ne 1) { throw 'Control-character recovery failed' }
Write-Output 'PASS: key validation, clipboard opt-in, hidden input and control-character recovery (fixtures only)'
