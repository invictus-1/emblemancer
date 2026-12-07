# Publish a new version: pwsh dev/release.ps1 1.0.1 "What changed"
# Commit your changes first. The app's "Check for updates" button finds the new version straight away.
param([Parameter(Mandatory)][ValidatePattern('^\d+\.\d+\.\d+$')][string]$Version, [Parameter(Mandatory)][string]$Notes)
$ErrorActionPreference = 'Stop'; $PSNativeCommandUseErrorActionPreference = $true
Set-Location (Split-Path $PSScriptRoot)
if (git status --porcelain) { throw 'There are uncommitted changes. Commit them first.' }

$toml = Get-Content Cargo.toml -Raw
Set-Content Cargo.toml ([regex]::new('(?m)^version = ".*"').Replace($toml, "version = `"$Version`"", 1)) -NoNewline
$env:RUSTFLAGS = "--remap-path-prefix=$HOME=home" # keep the builder's Windows user name out of the app
cargo test --release
cargo build --release
if (git status --porcelain) { git commit -am "Version $Version" }
git push origin HEAD
gh release create "v$Version" target/release/Emblemancer.exe --target (git rev-parse HEAD) --title "Emblemancer $Version" --notes $Notes
