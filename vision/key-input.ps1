# Local interactive input only. Never write clipboard/key values to the host or files.
function ConvertTo-EcoFitGeminiSecret {
    param([AllowEmptyString()][string]$Value)
    $normalized = $Value.Trim()
    if (!$normalized -or $normalized -notmatch '^[\x21-\x7e]+$' -or $normalized -match '["'']') {
        throw 'Invalid key input: empty, quotes, whitespace or control characters. Copy the raw API key, then choose C to read the clipboard instead of pressing Ctrl+V in the hidden prompt.'
    }
    try { return ConvertTo-SecureString -String $normalized -AsPlainText -Force }
    finally { $normalized = $null; $Value = $null }
}

function Read-EcoFitGeminiSecret {
    while ($true) {
        $typedSecret = $null
        $plain = $null
        try {
            $mode = (Read-Host 'Gemini key input: C then Enter = read copied key from clipboard; Enter = hidden typing').Trim()
            if ($mode -ieq 'C') {
                # Clipboard access happens only after the user explicitly selects C.
                $plain = [string](Get-Clipboard -Raw)
            } elseif ($mode -eq '') {
                $typedSecret = Read-Host 'Gemini API key (hidden)' -AsSecureString
                $plain = [System.Net.NetworkCredential]::new('', $typedSecret).Password
            } else {
                Write-Warning 'Choose C to read the clipboard, or press Enter for hidden typing.'
                continue
            }
            return ConvertTo-EcoFitGeminiSecret -Value $plain
        } catch {
            # Do not forward exception text: clipboard/terminal errors may contain input.
            Write-Warning 'Key input was not accepted. Copy only the API key (no quotes), then choose C. Press Ctrl+C to cancel.'
        } finally {
            $plain = $null
            if ($null -ne $typedSecret) { $typedSecret.Dispose() }
        }
    }
}
