#requires -Version 7
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$repo = 'webbase-x/xstage'
$tag = 'timeasset-stable'
$root = Join-Path $env:RUNNER_TEMP ('timeasset-setup-' + [guid]::NewGuid().ToString('N'))
$payload = Join-Path $root 'payload'
$out = Join-Path $root 'output'
$verified = Join-Path $root 'verified'
New-Item -ItemType Directory -Path $payload,$out,$verified -Force | Out-Null
function Invoke-Gh {
  param([Parameter(ValueFromRemainingArguments=$true)][string[]]$Arguments)
  $result = & gh @Arguments
  if ($LASTEXITCODE -ne 0) { throw "gh failed: $($Arguments -join ' ')" }
  return $result
}
function Get-Stable {
  $release = (Invoke-Gh api "repos/$repo/releases/tags/$tag" | Out-String | ConvertFrom-Json)
  if ($release.draft -or $release.prerelease -or $release.tag_name -cne $tag) { throw 'Not a published stable release' }
  return $release
}
function Assert-File($path,$size,$sha) {
  if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "File missing: $path" }
  if ((Get-Item -LiteralPath $path).Length -ne $size -or (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant() -cne $sha) { throw "SHA-256 or size mismatch: $path" }
}
function Get-Asset($release,$name) {
  $items = @($release.assets | Where-Object { $_.name -ceq $name })
  if ($items.Count -ne 1) { throw "Expected one asset: $name" }
  return $items[0]
}
function Assert-Asset($asset,$name,$size,$sha) {
  if ($asset.state -cne 'uploaded' -or $asset.size -ne $size -or $asset.digest -cne "sha256:$sha" -or $asset.browser_download_url -cne "https://github.com/$repo/releases/download/$tag/$name") { throw "Release asset mismatch: $name" }
}
function Assert-Portable($release,$meta) {
  if (-not $meta.ContainsKey('portable')) { return }
  $portable = $meta.portable
  $file = "X-Stage-TimeAsset-v$($meta.version)-Portable.zip"
  if ($portable.file -cne $file -or $portable.sha256 -cnotmatch '^[0-9a-f]{64}$' -or $portable.size -le 0 -or $portable.size -gt 157286400) { throw 'Invalid portable release metadata' }
  Assert-Asset (Get-Asset $release $file) $file $portable.size $portable.sha256
}
function Assert-Resources($folder, $expectedDigest) {
  $resources = Join-Path $folder 'Resources'
  $inventory = Join-Path $resources 'SHA256SUMS.txt'
  $digest = (Get-FileHash -LiteralPath $inventory -Algorithm SHA256).Hash
  if ($expectedDigest -and $digest -cne $expectedDigest) { throw 'Installed resource inventory differs from the verified EXE' }
  $files = @(Get-ChildItem -LiteralPath $resources -File -Recurse -Force)
  if ($files.Count -ne 140) { throw "Expected 92 resources, 47 scanner SDK files and one inventory in $resources" }
  $sdk = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'sdk-sha256.json') -Raw | ConvertFrom-Json -AsHashtable
  if ($sdk.Count -ne 47) { throw 'Incorrect scanner SDK inventory' }
  $seen = @{}
  foreach ($line in (Get-Content -LiteralPath $inventory -Encoding ascii)) {
    if ($line -cnotmatch '^([0-9a-f]{64})  (icons/[a-z0-9-]+\.(?:png|svg)|timeasset\.ico|personnel-template\.xlsx|hip_fk\.ps1|hip_sdk\.ps1|zk_sdk\.ps1|SDK/[A-Za-z0-9._/ -]+)$') { throw 'Malformed resource inventory' }
    $sha = $Matches[1]
    $relative = $Matches[2]
    if ($relative.StartsWith('SDK/')) {
      $key = $relative.Substring(4)
      if (-not $sdk.ContainsKey($key) -or $sdk[$key] -cne $sha) { throw "Unknown or changed SDK file: $relative" }
      $sdk.Remove($key)
    }
    if ($seen.ContainsKey($relative)) { throw "Duplicate resource: $relative" }
    $seen[$relative] = $true
    $actual = (Get-FileHash -LiteralPath (Join-Path $resources $relative) -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actual -cne $sha) { throw "Resource checksum mismatch: $relative" }
  }
  if ($seen.Count -ne 139 -or $sdk.Count -ne 0) { throw 'Incomplete resource or scanner SDK inventory' }
  return $digest
}
function Run-Checked($file,$arguments,$timeout=180) {
  $proc = Start-Process -FilePath $file -ArgumentList $arguments -PassThru -WindowStyle Hidden
  try {
    if (-not $proc.WaitForExit($timeout * 1000)) { $proc.Kill(); throw "Timed out: $file" }
    if ($proc.ExitCode -ne 0) { throw "Exit code $($proc.ExitCode): $file" }
  } finally { $proc.Dispose() }
}
$release = Get-Stable
$meta = $release.body | ConvertFrom-Json -AsHashtable
$v = [string]$meta.version
if ($v -cnotmatch '^\d{1,5}\.\d{1,5}\.\d{1,5}$' -or $meta.sha256 -cnotmatch '^[0-9a-f]{64}$' -or $meta.size -le 0 -or $meta.size -gt 157286400) { throw 'Invalid application release metadata' }
$name = "X-Stage-TimeAsset-v$v.exe"
$setupName = "X-Stage-TimeAsset-v$v-Setup.exe"
Assert-Asset (Get-Asset $release $name) $name $meta.size $meta.sha256
Assert-Portable $release $meta
if ($meta.setup -and $meta.setup.file -ceq $setupName -and $meta.setup.sha256 -cmatch '^[0-9a-f]{64}$' -and $meta.setup.size -gt 0) {
  Assert-Asset (Get-Asset $release $setupName) $setupName $meta.setup.size $meta.setup.sha256
  Write-Host "Verified Setup already published: $setupName"
  exit 0
}
if ([version]$v -lt [version]'0.3.88') { throw 'Resource export requires TimeAsset 0.3.88 or newer' }
Invoke-Gh release download $tag --repo $repo --pattern $name --dir $payload | Out-Host
$downloaded = Join-Path $payload $name
Assert-File $downloaded $meta.size $meta.sha256
$exe = Join-Path $payload 'X-Stage-TimeAsset.exe'
Move-Item -LiteralPath $downloaded -Destination $exe
Run-Checked $exe "--self-test --public-release-check --expect-version $v"
Run-Checked $exe '--export-resources'
$resourceDigest = Assert-Resources $payload
$iscc = @(
  (Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6\ISCC.exe'),
  (Join-Path $env:ProgramFiles 'Inno Setup 6\ISCC.exe')
) | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (-not $iscc) {
  choco install innosetup --yes --no-progress
  if ($LASTEXITCODE -ne 0) { throw 'Inno Setup installation failed' }
  $iscc = @(
    (Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6\ISCC.exe'),
    (Join-Path $env:ProgramFiles 'Inno Setup 6\ISCC.exe')
  ) | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
}
if (-not $iscc) { throw 'Inno Setup compiler missing' }
& $iscc "/DAppVersion=$v" "/DPayloadDir=$payload" "/DOutDir=$out" (Join-Path $PSScriptRoot 'TimeAsset.iss')
if ($LASTEXITCODE -ne 0) { throw 'Installer build failed' }
$setup = Join-Path $out $setupName
$setupSize = (Get-Item -LiteralPath $setup).Length
$setupSha = (Get-FileHash -LiteralPath $setup -Algorithm SHA256).Hash.ToLowerInvariant()
# Exercise installation, application self-test, and removal on a clean Windows runner.
$install = Join-Path $root 'Installed App'
$sentinel = Join-Path $root 'preserve-data.txt'
Set-Content -LiteralPath $sentinel -Value 'preserve'
Run-Checked $setup ('/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP- /TASKS="" /DIR="' + $install + '"')
$installedExe = Join-Path $install 'X-Stage-TimeAsset.exe'
Assert-File $installedExe $meta.size $meta.sha256
Assert-Resources $install $resourceDigest | Out-Null
Run-Checked $installedExe "--self-test --public-release-check --expect-version $v"
# Reinstall the same verified payload and check that non-application data survives.
Set-Content -LiteralPath (Join-Path $install 'preserve-user-file.txt') -Value 'preserve'
Run-Checked $setup ('/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP- /TASKS="" /DIR="' + $install + '"')
Assert-File $installedExe $meta.size $meta.sha256
Assert-Resources $install $resourceDigest | Out-Null
if (-not (Test-Path (Join-Path $install 'preserve-user-file.txt'))) { throw 'Reinstall removed user file' }
$uninstall = Get-ChildItem -LiteralPath $install -Filter 'unins*.exe' | Select-Object -First 1
if (-not $uninstall) { throw 'Uninstaller missing' }
Run-Checked $uninstall.FullName '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART'
if (Test-Path -LiteralPath $installedExe) { throw 'Uninstall did not remove application' }
if (-not (Test-Path $sentinel) -or -not (Test-Path (Join-Path $install 'preserve-user-file.txt'))) { throw 'Uninstall removed user data' }
# Never overwrite or announce a setup against a different application release.
$current = Get-Stable
$currentMeta = $current.body | ConvertFrom-Json -AsHashtable
if ($current.id -ne $release.id -or $currentMeta.version -cne $v -or $currentMeta.sha256 -cne $meta.sha256 -or $currentMeta.size -ne $meta.size) { throw 'Application release changed while building; run again' }
if (@($current.assets | Where-Object {$_.name -ceq $setupName}).Count -gt 0) { throw 'Setup asset already exists without verified metadata; inspect before replacing' }
Invoke-Gh release upload $tag $setup --repo $repo | Out-Host
Invoke-Gh release download $tag --repo $repo --pattern $setupName --dir $verified | Out-Host
Assert-File (Join-Path $verified $setupName) $setupSize $setupSha
$current = Get-Stable
$currentMeta = $current.body | ConvertFrom-Json -AsHashtable
if ($current.id -ne $release.id -or $currentMeta.version -cne $v -or $currentMeta.sha256 -cne $meta.sha256 -or $currentMeta.size -ne $meta.size) { throw 'Application release changed before setup announcement' }
Assert-Asset (Get-Asset $current $setupName) $setupName $setupSize $setupSha
Assert-Portable $current $currentMeta
$currentMeta['setup'] = @{file=$setupName;size=$setupSize;sha256=$setupSha}
$notes = Join-Path $root 'release.json'
$currentMeta | ConvertTo-Json -Compress -Depth 10 | Set-Content -LiteralPath $notes -Encoding utf8NoBOM
Invoke-Gh release edit $tag --repo $repo --notes-file $notes --latest=false | Out-Host
$final = Get-Stable
$finalMeta = $final.body | ConvertFrom-Json -AsHashtable
Assert-Portable $final $finalMeta
if ($finalMeta.setup.sha256 -cne $setupSha -or $finalMeta.sha256 -cne $meta.sha256) { throw 'Published manifest mismatch' }
Write-Host "SUCCESS: $setupName installed, self-tested, reinstalled, uninstalled, uploaded and SHA-256 verified."
