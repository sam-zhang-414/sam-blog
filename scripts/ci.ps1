<#
.SYNOPSIS
  本地 CI：跑和 GitHub Actions 一样的检查（typecheck + build）

.DESCRIPTION
  对应 .github/workflows/ci.yml 的 Typecheck / Build 两步。
  推 PR 之前先跑这个，省得等 Actions 反馈。

.EXAMPLE
  .\scripts\ci.ps1
  .\scripts\ci.ps1 -SkipBuild
#>
param([switch]$SkipBuild)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root

Write-Host '=== 本地 CI ===' -ForegroundColor Cyan
Write-Host ("Node " + (node -v) + " / npm " + (npm -v)) -ForegroundColor DarkGray

Write-Host "`n[1/2] Typecheck (tsc --noEmit)" -ForegroundColor Cyan
npm run typecheck
if ($LASTEXITCODE -ne 0) { Write-Host 'Typecheck 失败，先修再发 PR。' -ForegroundColor Red; exit 1 }

if (-not $SkipBuild) {
  Write-Host "`n[2/2] Build (next build)" -ForegroundColor Cyan
  npm run build
  if ($LASTEXITCODE -ne 0) { Write-Host 'Build 失败，先修再发 PR。' -ForegroundColor Red; exit 1 }
} else {
  Write-Host "`n[2/2] Build 已跳过（-SkipBuild）" -ForegroundColor Yellow
}

Write-Host "`n本地 CI 通过。" -ForegroundColor Green
