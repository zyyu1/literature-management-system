# P0-STORE live run 5 - one-shot runner script (A117 / DEC-60, R7 per-device plan)
# Approval P0STORE-ACCESS-02-20261129-c6693cc - exact c6693cc00e4eab6c27620306ecfc90d0ee3ff5fe - ONE run only.
#
# Usage (normal, NON-admin PowerShell):
#   1. Optional: put the test account's login e-mail between the quotes on the $Email line below
#      (in your LOCAL copy only - never commit it). If you leave it empty, the script asks for it.
#   2. powershell -ExecutionPolicy Bypass -File .\run5.ps1
#      (or: powershell -ExecutionPolicy Bypass -File .\run5.ps1 -NodePath "C:\...\node.exe")
#   3. When asked, type the NEW Nutstore app password (masked). Nothing else is needed.
#
# The script never prints, stores or sends the e-mail or password. It refuses to run a second time.

param(
  [string]$NodePath = "",
  [string]$Email = ""
)

$ErrorActionPreference = 'Stop'
$Sha      = 'c6693cc00e4eab6c27620306ecfc90d0ee3ff5fe'
$Approval = 'P0STORE-ACCESS-02-20261129-c6693cc'
$Root     = 'C:\lms-p0store-live5'
$Repo     = 'https://github.com/zyyu1/literature-management-system.git'
$Trace    = Join-Path $Root 'p0store-live-trace.jsonl'
$Console  = Join-Path $Root 'p0store-live-console.txt'
$Marker   = Join-Path $Root 'RUN5_STARTED.txt'

function Stop-Run([string]$msg) {
  Write-Host ""
  Write-Host "STOPPED (no live request was sent): $msg" -ForegroundColor Red
  Write-Host "Tell the Design window this line. Do not retry on your own."
  exit 9
}
function Ok([string]$msg) { Write-Host "  OK  $msg" -ForegroundColor Green }

Write-Host "=== P0-STORE live run 5 - preflight (offline-safe, nothing secret yet) ===" -ForegroundColor Cyan

# 0. one run only
if (Test-Path $Marker) { Stop-Run "run 5 was already started on this machine ($Marker exists). The approval is one run only." }
if ((Test-Path $Trace) -or (Test-Path $Console)) { Stop-Run "output files already exist in $Root." }

# 1. not elevated
$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if ($principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { Stop-Run "this PowerShell is elevated (Administrator). Open a normal PowerShell." }
Ok "PowerShell is not elevated"

# 2. git checkout of the exact SHA
if (-not (Get-Command git -ErrorAction SilentlyContinue)) { Stop-Run "git not found on PATH." }
if (-not (Test-Path $Root)) {
  git clone --quiet $Repo $Root
  if ($LASTEXITCODE -ne 0) { Stop-Run "git clone failed." }
}
Set-Location $Root
git fetch --quiet origin pull/9/head
if ($LASTEXITCODE -ne 0) { Stop-Run "git fetch of PR #9 failed." }
git checkout --quiet --detach $Sha
if ($LASTEXITCODE -ne 0) { Stop-Run "git checkout of $Sha failed." }
$head = (git rev-parse HEAD).Trim()
if ($head -ne $Sha) { Stop-Run "HEAD is $head, expected $Sha." }
$dirty = (git status --porcelain)
if ($dirty) { Stop-Run "working tree is not clean." }
Ok "exact SHA $Sha, clean tree"

# 3. pinned Node v22.23.5 x64 with the recorded hash
function Test-PinnedNode([string]$p) {
  if (-not $p -or -not (Test-Path $p)) { return $false }
  try {
    $v = (& $p -v).Trim()
    $a = (& $p -p "process.arch").Trim()
    $h = (Get-FileHash $p -Algorithm SHA256).Hash
  } catch { return $false }
  return ($v -eq 'v22.23.5' -and $a -eq 'x64' -and $h.StartsWith('247E9693') -and $h.EndsWith('BDF38A'))
}
if ($NodePath) {
  if (-not (Test-PinnedNode $NodePath)) { Stop-Run "the given -NodePath is not the pinned v22.23.5 x64 build (version/arch/hash mismatch)." }
  $node = $NodePath
} elseif (Test-PinnedNode 'D:\deepseek harness\lms-execution\runtime\node-v22.23.5-win-x64\node.exe') {
  $node = 'D:\deepseek harness\lms-execution\runtime\node-v22.23.5-win-x64\node.exe'   # path found in run 2
} else {
  Write-Host "  ..  searching for the pinned node.exe (v22.23.5 x64), this can take a minute"
  $roots = @($env:USERPROFILE, 'C:\tools', 'C:\node', 'C:\Program Files', 'D:\') | Where-Object { $_ -and (Test-Path $_) }
  $node = $null
  foreach ($r in $roots) {
    $cands = Get-ChildItem -Path $r -Filter node.exe -Recurse -Depth 6 -ErrorAction SilentlyContinue |
             Where-Object { $_.FullName -match '22\.23\.5' -or $_.DirectoryName -match 'node' }
    foreach ($c in $cands) { if (Test-PinnedNode $c.FullName) { $node = $c.FullName; break } }
    if ($node) { break }
  }
  if (-not $node) { Stop-Run "pinned node.exe v22.23.5 x64 not found. Re-run with -NodePath `"<full path to node.exe>`"." }
}
Ok "pinned Node: $node"

Set-Location (Join-Path $Root 'packages\p0store-nutstore-probe')
if (-not (Test-Path 'plans\live-nutstore-plan-r7.json')) { Stop-Run "live plan not found." }
Ok "probe package found"

# 4. credentials (only now)
Write-Host ""
Write-Host "=== Credentials (typed here only; never shown, stored or sent) ===" -ForegroundColor Cyan
if (-not $Email) { $secMail = Read-Host "Nutstore test-account login e-mail (hidden)" -AsSecureString; $Email = [System.Net.NetworkCredential]::new("", $secMail).Password; Remove-Variable secMail }
$Email = $Email.Trim()
if ($Email -notmatch '^[^\s:@]+@[^\s:@]+\.[^\s:@]+$') { Stop-Run "the e-mail does not look valid." }
$sec = Read-Host "NEW Nutstore app password" -AsSecureString
$pw = [System.Net.NetworkCredential]::new("", $sec).Password
Remove-Variable sec
if (-not $pw) { Stop-Run "empty password." }

# 5. the one live run
Write-Host ""
Write-Host "=== Live run (one time) ===" -ForegroundColor Cyan
Set-Content -Path $Marker -Value ("run 5 started " + (Get-Date -Format o) + " approval " + $Approval)
$env:P0STORE_WEBDAV_USER = $Email
$env:P0STORE_WEBDAV_PASSWORD = $pw
$ErrorActionPreference = 'Continue'   # PowerShell 5.1 turns native stderr into errors; do not abort mid-run
try {
  & $node src/runner.mjs --plan plans/live-nutstore-plan-r7.json --trace $Trace --live --approval $Approval *> $Console
  $code = $LASTEXITCODE
} finally {
  Remove-Item Env:P0STORE_WEBDAV_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:P0STORE_WEBDAV_USER -ErrorAction SilentlyContinue
}
$ErrorActionPreference = 'Stop'

# 6. leak scan (counts only, nothing printed)
$forms = @(
  $pw, $Email,
  [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($pw)),
  [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes("$($Email):$($pw)"))
)
$hits = 0
foreach ($f in @($Trace, $Console)) {
  if (Test-Path $f) {
    $text = Get-Content -Raw -Path $f
    foreach ($s in $forms) { if ($s -and $text.Contains($s)) { $hits++ } }
  }
}
$pw = $null; $Email = $null; $forms = $null
[GC]::Collect()

# 7. report
Write-Host ""
Write-Host "=== Result (send this block to the Design window) ===" -ForegroundColor Cyan
Write-Host "exit=$code"
if (Test-Path $Console) {
  $c = Get-Content -Raw -Path $Console
  foreach ($line in ($c -split "`r?`n")) {
    if ($line -match '"(verdict|rule|mode)"\s*:' -or $line -match '(REFUSED|PLAN_REJECTED|RUNNER_ERROR|usage):') { Write-Host $line.Trim() }
  }
  $m = [regex]::Match($c, '"stop"\s*:\s*\{[^}]*\}')
  if ($m.Success) { Write-Host (($m.Value -replace '\s+', ' ')) }
}
Write-Host "leakScanHits=$hits   (must be 0)"
Write-Host "files: $Trace ; $Console"
Write-Host ""
Write-Host "Now: 1) revoke this app password in Nutstore; 2) look at /LMS-P0STORE/ in the Nutstore web UI (do not delete);" -ForegroundColor Yellow
Write-Host "     3) send the block above to the Design window. Do NOT run this script again." -ForegroundColor Yellow
if ($hits -ne 0) { Write-Host "LEAK: do not share the files; tell Design." -ForegroundColor Red }
