[CmdletBinding()]
param([string]$ProfilePath, [string]$DataPath, [switch]$Fullscreen, [switch]$Dev, [switch]$Diagnostics, [string]$SmokeScreenshot)
$ErrorActionPreference = 'Stop'
$repoRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
if (-not $ProfilePath) { $ProfilePath = Join-Path $repoRoot '.local/ally-profile' }
if (-not $DataPath) { $DataPath = Join-Path $repoRoot 'gamedata/ultima5' }
$desktop = Join-Path $repoRoot 'desktop'
$electron = Join-Path $desktop 'node_modules/electron/dist/electron.exe'
if (-not (Test-Path -LiteralPath $electron -PathType Leaf)) { throw 'Local Electron is missing. Prepare desktop dependencies locally before launching.' }
if (-not (Test-Path -LiteralPath (Join-Path $desktop 'app/index.html') -PathType Leaf)) { throw 'Prebuilt desktop/app/index.html is missing. Build the web app and desktop bundle first.' }
# Main validates confinement, including junctions, before touching storage. No shell or system install is used.
$launchArgs = @($desktop, '--ally-playtest', '--ally-profile', $ProfilePath, '--ally-data', $DataPath, '--no-update-check', '--no-auto-update')
if ($Fullscreen) { $launchArgs += '--fullscreen' } else { $launchArgs += '--windowed' }
if ($Dev) { $launchArgs += '--dev' }
if ($Diagnostics) { $launchArgs += '--ally-diagnostics' }
$start = New-Object System.Diagnostics.ProcessStartInfo
$start.FileName = $electron
$start.WorkingDirectory = $desktop
$start.UseShellExecute = $false
$start.CreateNoWindow = $true
$start.Arguments = ($launchArgs | ForEach-Object {
    if ($_ -match '["\r\n]') { throw 'Launch arguments cannot contain quotes or newlines.' }
    '"' + ($_ -replace '(\\+)$', '$1$1') + '"'
}) -join ' '
# Only the child's environment changes; the parent PowerShell/Steam environment is preserved.
foreach ($key in @('SteamAppId', 'SteamGameId', 'SteamOverlayGameId', 'STEAM_COMPAT_APP_ID', 'SteamUser', 'ELECTRON_RUN_AS_NODE', 'ULTIMA5_SMOKE')) { $start.EnvironmentVariables.Remove($key) }
if ($SmokeScreenshot) {
    $shot = [IO.Path]::GetFullPath($SmokeScreenshot)
    $localRoot = [IO.Path]::GetFullPath((Join-Path $repoRoot '.local')) + [IO.Path]::DirectorySeparatorChar
    if (-not $shot.StartsWith($localRoot, [StringComparison]::OrdinalIgnoreCase)) { throw 'Smoke screenshot must be under this checkout .local.' }
    $start.EnvironmentVariables['ULTIMA5_SMOKE'] = $shot
}
Write-Host "Starting isolated Ally playtest: $ProfilePath"
$process = [Diagnostics.Process]::Start($start)
$process.WaitForExit()
exit $process.ExitCode
