param([int]$Width=1376,[int]$Height=864)
$ErrorActionPreference='Stop'
$old=$env:YUNXI_TEST_ROOT
try {
    $env:YUNXI_TEST_ROOT=Join-Path $env:TEMP ('yunxi-atlas-public-'+[guid]::NewGuid().ToString('N'))
    $qa=Join-Path $env:YUNXI_TEST_ROOT 'QA'
    Write-Output $qa
    $app=Start-Process -FilePath "$PSScriptRoot\..\host\QA.exe" -ArgumentList $Width,$Height -WindowStyle Hidden -PassThru
    if (!$app.WaitForExit(190000)) { throw 'Window timed out' }
    $result=Get-Content -Raw -Encoding UTF8 -LiteralPath "$qa/result.json"
    Write-Output $result
    $report=$result|ConvertFrom-Json
    if ($app.ExitCode -or $report.error -or $report.errors -or $report.shots.Count -ne 6) { throw 'Desktop checks failed' }
} finally { $env:YUNXI_TEST_ROOT=$old }
