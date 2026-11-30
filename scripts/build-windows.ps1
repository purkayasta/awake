$ErrorActionPreference = 'Stop'
# Run from an MSVC developer environment for the requested target architecture.
$arch = $env:VSCMD_ARG_TGT_ARCH
if ($arch -notin @('x64', 'arm64')) { throw 'Use an MSVC x64 or ARM64 developer shell.' }
$root = Split-Path $PSScriptRoot -Parent
$out = Join-Path $root "native/bin/$arch"
New-Item -ItemType Directory -Force -Path $out | Out-Null
Push-Location $out
try {
    & cl.exe /nologo /TC /W4 /WX /O1 /MT /GS /guard:cf /sdl `
        (Join-Path $root 'native/awake.c') /Fe:awake-helper.exe `
        /link kernel32.lib /DYNAMICBASE /NXCOMPAT /GUARD:CF /Brepro
    if ($LASTEXITCODE -ne 0) { throw 'Windows helper compilation failed.' }
    Remove-Item *.obj -ErrorAction SilentlyContinue
    Get-Item awake-helper.exe | Select-Object Name, Length
} finally { Pop-Location }
