$ErrorActionPreference = 'Stop'
$helper = Join-Path (Split-Path $PSScriptRoot -Parent) 'native/bin/x64/awake-helper.exe'
function Start-Helper {
    $info = New-Object System.Diagnostics.ProcessStartInfo
    $info.FileName = $helper
    $info.UseShellExecute = $false
    $info.CreateNoWindow = $true
    $info.RedirectStandardInput = $true
    $info.RedirectStandardOutput = $true
    $info.RedirectStandardError = $true
    $process = New-Object System.Diagnostics.Process
    $process.StartInfo = $info
    if (-not $process.Start()) { throw 'Helper did not start.' }
    $ready = $process.StandardOutput.ReadLineAsync()
    if (-not $ready.Wait(5000) -or $ready.Result -ne 'AWAKE_READY') {
        $process.Kill()
        throw 'Helper did not acknowledge its power request.'
    }
    return $process
}
function Assert-PowerRequest([bool]$expected) {
    $requests = & powercfg.exe /requests 2>&1 | Out-String
    if ($LASTEXITCODE -ne 0) { throw 'Cannot inspect power requests; run the helper smoke test in an elevated test terminal.' }
    if (($requests -match 'awake-helper\.exe') -ne $expected) { throw "Unexpected Code Awake request presence: expected $expected" }
}
$p = Start-Helper
try {
    Assert-PowerRequest $true
    $p.StandardInput.Close()
    if (-not $p.WaitForExit(5000) -or $p.ExitCode -ne 0) { throw 'Helper did not exit cleanly after EOF.' }
    Assert-PowerRequest $false
} finally { if (-not $p.HasExited) { $p.Kill(); $p.WaitForExit() }; $p.Dispose() }
$p = Start-Helper
try {
    Assert-PowerRequest $true
    $p.Kill()
    if (-not $p.WaitForExit(5000)) { throw 'Helper survived forced termination.' }
    Assert-PowerRequest $false
} finally { $p.Dispose() }
Write-Output 'Helper acquired a request, exited after EOF, and tolerated forced termination.'
Write-Output 'Request removal was verified with powercfg; actual sleep/lock behavior still requires the manual checklist.'
