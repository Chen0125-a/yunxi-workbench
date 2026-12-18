param([switch]$QA, [switch]$Offline)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$root = $PSScriptRoot
$cache = Join-Path $root '.build'
$null = New-Item -ItemType Directory -Path $cache -Force
Add-Type -AssemblyName System.IO.Compression.FileSystem

function Get-PinnedArchive($name, $uri, $sha) {
    $archive = Join-Path $cache ($name + '.zip')
    if (!(Test-Path -LiteralPath $archive)) {
        if ($Offline) { throw "Missing archive $name" }
        Invoke-WebRequest -UseBasicParsing -Uri $uri -OutFile $archive
    }
    if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne $sha) {
        throw "Checksum failed for $name. Inspect the archive before retrying."
    }
    return $archive
}
function Export-ZipFiles($file, $entries, $to) {
    $pkg = [IO.Compression.ZipFile]::OpenRead($file)
    try {
        foreach ($key in $entries.Keys) {
            $part = $pkg.GetEntry($key)
            if (!$part) { throw "File not found in archive: $key" }
            [IO.Compression.ZipFileExtensions]::ExtractToFile($part,(Join-Path $to $entries[$key]),$true)
        }
    } finally { $pkg.Dispose() }
}

$web = Get-PinnedArchive 'webview2-1.0.2903.40' 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.2903.40/microsoft.web.webview2.1.0.2903.40.nupkg' 'ef128016dd1e51c59178c827ed5b8aa3322c57afa8675d930f8109505542ad74'
$node = Get-PinnedArchive 'node-v24.15.0-win-x64' 'https://nodejs.org/dist/v24.15.0/node-v24.15.0-win-x64.zip' 'cc5149eabd53779ce1e7bdc5401643622d0c7e6800ade18928a767e940bb0e62'
Export-ZipFiles $web @{
    'lib/net462/Microsoft.Web.WebView2.Core.dll'='Microsoft.Web.WebView2.Core.dll'
    'lib/net462/Microsoft.Web.WebView2.WinForms.dll'='Microsoft.Web.WebView2.WinForms.dll'
    'runtimes/win-x64/native/WebView2Loader.dll'='WebView2Loader.dll'
    'LICENSE.txt'='WebView2-LICENSE.txt'
    'NOTICE.txt'='WebView2-NOTICE.txt'
} $cache
Export-ZipFiles $node @{
    'node-v24.15.0-win-x64/node.exe'='node.exe'
    'node-v24.15.0-win-x64/LICENSE'='Node-LICENSE.txt'
} $cache
if ((Get-FileHash -LiteralPath "$cache/node.exe").Hash -ne '3331e1ffe19874215472217c5e94f5a0c6d8e18c4ac7111d3937aa0ad5e9b4a5') { throw 'Node mismatch' }

# Create the icon locally from the same node-and-link motif as the documentation.
Add-Type -AssemblyName System.Drawing
$bitmap = [Drawing.Bitmap]::new(128,128)
$g = [Drawing.Graphics]::FromImage($bitmap)
$g.SmoothingMode = 'AntiAlias'
$blue = [Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(33,97,223))
$pen = [Drawing.Pen]::new([Drawing.Color]::White,9)
try {
    $g.FillEllipse($blue,1,1,126,126)
    $g.DrawLine($pen,34,39,64,68)
    $g.DrawLine($pen,64,68,94,39)
    $g.DrawLine($pen,64,68,64,98)
    foreach($p in @(@(34,39),@(94,39),@(64,98))) {
        $g.FillEllipse([Drawing.Brushes]::White,($p[0]-13),($p[1]-13),26,26)
    }
    $stream = [IO.MemoryStream]::new()
    $bitmap.Save($stream,[Drawing.Imaging.ImageFormat]::Png)
    $writer = [IO.BinaryWriter]::new([IO.File]::Create("$cache/yunxi.ico"))
    try {
        $writer.Write([byte[]](0,0,1,0,1,0,128,128,0,0,1,0,32,0))
        $writer.Write([int]$stream.Length)
        $writer.Write([int]22)
        $writer.Write($stream.ToArray())
    } finally { $writer.Dispose(); $stream.Dispose() }
} finally { $pen.Dispose(); $blue.Dispose(); $g.Dispose(); $bitmap.Dispose() }

$csc = "$env:SystemRoot\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$flags = @('/nologo','/target:winexe','/platform:x64','/optimize+','/codepage:65001','/r:System.Web.Extensions.dll',
    '/win32icon:yunxi.ico','/resource:WebView2-LICENSE.txt,license','/resource:WebView2-NOTICE.txt,notice',
    '/resource:WebView2Loader.dll,loader')
foreach ($part in 'WinForms','Core') {
    $n = "Microsoft.Web.WebView2.$part"
    $flags += @("/r:$n.dll","/resource:$n.dll,$n")
}
$src = @('App','Desktop','Service','Preview','Paste','Shell') | ForEach-Object { "$root\host\$_.cs" }
Push-Location -LiteralPath $cache
try {
    & $csc @flags '/out:Yunxi.exe' @src
    if ($LASTEXITCODE) { throw 'Compile failed' }
    if ($QA) {
        & $csc @flags '/define:QA' "/out:$root\host\QA.exe" @src "$root\host\QA.cs"
        if ($LASTEXITCODE) { throw 'QA compile failed' }
    }
} finally { Pop-Location }

$version = (& "$cache/node.exe" -p "require(process.argv[1]).release" "$root/ui/platform.js")
if ($version -notmatch '^\d+\.\d+\.\d+$' -or (Get-Item -LiteralPath "$cache/Yunxi.exe").VersionInfo.FileVersion -ne "$version.0") { throw 'Version mismatch' }
foreach ($test in 'backend.cjs','review-roundtrip.cjs','review151.cjs','doc-tree.mjs','rail214.mjs','prompt-index213.mjs','sites215.mjs') {
    & "$cache/node.exe" "$root/tests/$test"
    if ($LASTEXITCODE) { throw "Test failed: $test" }
}
# The staging folder is unique. No data from an installed copy enters the ZIP.
$stage = Join-Path $cache ([guid]::NewGuid().ToString('N'))
$out = Join-Path $root 'dist'
foreach ($part in $stage,"$stage/runtime","$stage/ui","$stage/server",$out) {
    $null = New-Item -ItemType Directory -Path $part -Force
}
foreach ($name in 'Yunxi.exe','WebView2-LICENSE.txt','WebView2-NOTICE.txt') {
    Copy-Item -LiteralPath "$cache/$name" -Destination $stage
}
foreach ($name in 'node.exe','Node-LICENSE.txt') {
    Copy-Item -LiteralPath "$cache/$name" -Destination "$stage/runtime"
}
foreach ($name in 'LICENSE','THIRD_PARTY.md','START.md') {
    Copy-Item -LiteralPath "$root/$name" -Destination $stage
}
foreach ($file in Get-Content -LiteralPath "$root/package-files.txt") {
    if ($file -notmatch '^(ui|server)/[a-zA-Z0-9_-]+\.(js|cjs|css|txt|html|svg)$') { throw "Invalid file $file" }
    Copy-Item -LiteralPath "$root/$file" -Destination "$stage/$file"
}
$base = "Yunxi-$version-win-x64.zip"
[IO.Compression.ZipFile]::CreateFromDirectory($stage,"$stage.zip",[IO.Compression.CompressionLevel]::Optimal,$false)
Copy-Item -LiteralPath "$stage.zip" -Destination "$out/$base" -Force
$hash = (Get-FileHash -LiteralPath "$out/$base").Hash.ToLowerInvariant()
[IO.File]::WriteAllText("$out/SHA256SUMS.txt","$hash  $base"+[Environment]::NewLine,[Text.Encoding]::ASCII)
Write-Output "Built $base  SHA256 $hash"
