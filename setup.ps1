Set-Location $PSScriptRoot
$ErrorActionPreference = "Stop"
if (Test-Path .env) {
    Write-Host "Existing .env preserved."
    exit
}
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
try {
    $lines = foreach ($name in 'MYSQL_ROOT_PASSWORD','MYSQL_PASSWORD','SESSION_SECRET','SKILLSWAP_ADMIN_PASSWORD','SKILLSWAP_PRINCES_PASSWORD','SKILLSWAP_CHRISTIAN_PASSWORD','SKILLSWAP_MATTEO_PASSWORD','SKILLSWAP_ALEX_PASSWORD') {
        $bytes = New-Object byte[] 24
        $rng.GetBytes($bytes)
        "$name=" + [BitConverter]::ToString($bytes).Replace('-','').ToLowerInvariant()
    }
    $file = [System.IO.File]::Open((Join-Path $PSScriptRoot '.env'), 'CreateNew')
    try {
        $writer = New-Object System.IO.StreamWriter($file, [System.Text.Encoding]::ASCII)
        try { $writer.WriteLine(($lines -join "`n")) } finally { $writer.Dispose() }
    } finally { $file.Dispose() }
} finally { $rng.Dispose() }
Write-Host "Private .env generated. Never upload .env to GitHub."
Write-Host "Next: docker compose up -d --build"
