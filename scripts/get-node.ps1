# Downloads Node.js from nodejs.org into .node, checks it against the published checksum, and installs nothing else.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$root = Split-Path -Parent $PSScriptRoot
$target = Join-Path $root '.node'
$work = Join-Path $root '.node-download'
$base = 'https://nodejs.org/dist/latest-v26.x'

try {
  $machine = if ($env:PROCESSOR_ARCHITEW6432) { $env:PROCESSOR_ARCHITEW6432 } else { $env:PROCESSOR_ARCHITECTURE }
  $arch = if ($machine -eq 'ARM64') { 'arm64' } else { 'x64' }

  if (Test-Path -LiteralPath $work) { Remove-Item -LiteralPath $work -Recurse -Force }
  New-Item -ItemType Directory -Path $work | Out-Null

  $sums = Join-Path $work 'sums.txt'
  Invoke-WebRequest -UseBasicParsing "$base/SHASUMS256.txt" -OutFile $sums
  $line = Get-Content -LiteralPath $sums | Where-Object { $_ -match "^([0-9a-f]{64})\s+(node-v[\d.]+-win-$arch\.zip)$" } | Select-Object -First 1
  if (-not $line) { throw "No Node.js download was found for this computer ($arch)." }
  $expected, $name = $line -split '\s+'

  $zip = Join-Path $work 'node.zip'
  Invoke-WebRequest -UseBasicParsing "$base/$name" -OutFile $zip
  if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $expected) { throw 'The Node.js download was damaged.' }

  Add-Type -AssemblyName System.IO.Compression.FileSystem
  [IO.Compression.ZipFile]::ExtractToDirectory($zip, $work)
  if (Test-Path -LiteralPath $target) { Remove-Item -LiteralPath $target -Recurse -Force }
  Move-Item -LiteralPath (Join-Path $work ($name -replace '\.zip$', '')) -Destination $target
} catch {
  Write-Host "  $($_.Exception.Message)"
  exit 1
} finally {
  if (Test-Path -LiteralPath $work) { Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue }
}
exit 0
