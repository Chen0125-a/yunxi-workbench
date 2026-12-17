param([int]$Width=1376,[int]$Height=864)
$ErrorActionPreference='Stop'
$old=$env:YUNXI_TEST_ROOT
try {
    $env:YUNXI_TEST_ROOT=Join-Path $env:TEMP ('yunxi-atlas-public-'+[guid]::NewGuid().ToString('N'))
    $qa=Join-Path $env:YUNXI_TEST_ROOT 'QA'
    # Offline, synthetic favicons only. No browser profile or network access.
    Add-Type -AssemblyName System.Drawing
    [void][IO.Directory]::CreateDirectory($env:YUNXI_TEST_ROOT)
    $lines=@('<!DOCTYPE NETSCAPE-Bookmark-file-1>','<DL><p>')
    $colors=@('3055C9','02807C','AE406B','6248CA','BB641D','486399','7354CA','067C67','B33049','325885','763D60','0C7575')
    foreach($i in 0..($colors.Count-1)){
        $bitmap=[Drawing.Bitmap]::new(48,48)
        $g=[Drawing.Graphics]::FromImage($bitmap)
        $font=[Drawing.Font]::new('Segoe UI',29,[Drawing.FontStyle]::Bold,[Drawing.GraphicsUnit]::Pixel)
        $buffer=[IO.MemoryStream]::new()
        try{
            $g.SmoothingMode='AntiAlias'
            $g.TextRenderingHint='AntiAliasGridFit'
            $g.Clear([Drawing.ColorTranslator]::FromHtml('#'+$colors[$i]))
            $letter='CTFLMPRWESNI'[$i].ToString()
            $size=$g.MeasureString($letter,$font)
            $g.DrawString($letter,$font,[Drawing.Brushes]::White,[single](24-$size.Width/2),[single](24-$size.Height/2))
            $bitmap.Save($buffer,[Drawing.Imaging.ImageFormat]::Png)
            $lines+='<DT><A HREF="https://tool'+$i+'.example/" ICON="data:image/png;base64,'+[Convert]::ToBase64String($buffer.ToArray())+'">Tool</A>'
        } finally { $buffer.Dispose();$font.Dispose();$g.Dispose();$bitmap.Dispose() }
    }
    $lines+='</DL><p>'
    [IO.File]::WriteAllLines((Join-Path $env:YUNXI_TEST_ROOT 'sample.html'),$lines,[Text.UTF8Encoding]::new($false))
    Write-Output $qa
    $app=Start-Process -FilePath "$PSScriptRoot\..\host\QA.exe" -ArgumentList $Width,$Height -WindowStyle Hidden -PassThru
    if (!$app.WaitForExit(190000)) { throw 'Window timed out' }
    $result=Get-Content -Raw -Encoding UTF8 -LiteralPath "$qa/result.json"
    Write-Output $result
    $report=$result|ConvertFrom-Json
    if ($app.ExitCode -or $report.error -or $report.errors -or $report.shots.Count -ne 7) { throw 'Desktop checks failed' }
} finally { $env:YUNXI_TEST_ROOT=$old }
