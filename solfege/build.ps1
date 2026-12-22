param([switch]$Verify)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$runtime = Join-Path $PSScriptRoot 'runtime'
$stage = Join-Path $PSScriptRoot 'MusePractice.exe'
$extra = @()
if ($Verify) {
    $stage=Join-Path $root 'MuseVerify.exe'
    $extra=@('/define:VERIFY',(Join-Path $root 'work\ear-test\Verify.cs'))
}
& $compiler /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 "/out:$stage" "/win32icon:$(Join-Path $root 'desktop\muse.ico')" /reference:System.dll /reference:System.Drawing.dll /reference:System.Windows.Forms.dll "/reference:$runtime\Microsoft.Web.WebView2.Core.dll" "/reference:$runtime\Microsoft.Web.WebView2.WinForms.dll" (Join-Path $PSScriptRoot 'Launcher.cs') (Join-Path $PSScriptRoot 'Omr.cs') @extra
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
if (!$Verify) { Copy-Item -LiteralPath $stage -Destination (Join-Path $root '拾谱.exe') -Force }

