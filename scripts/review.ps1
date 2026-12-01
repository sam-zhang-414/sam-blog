<#
.SYNOPSIS
  本地运行 AI 代码审查（智谱 GLM-4.6），结果写入 review-report.md

.EXAMPLE
  .\scripts\review.ps1
  .\scripts\review.ps1 -Base origin/main
  .\scripts\review.ps1 -Staged -NoFail
#>
param(
  [string]$Base = '',
  [switch]$Staged,
  [switch]$NoFail
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root

# 从 .env.local / .env 读取密钥，不覆盖已存在的进程环境变量
foreach ($file in @('.env.local', '.env')) {
  $path = Join-Path $root $file
  if (-not (Test-Path $path)) { continue }
  Get-Content $path -Encoding utf8 | ForEach-Object {
    if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$') {
      $k = $matches[1]
      $v = $matches[2].Trim().Trim('"').Trim("'")
      if (-not [Environment]::GetEnvironmentVariable($k) -and $v) {
        [Environment]::SetEnvironmentVariable($k, $v, 'Process')
      }
    }
  }
}

if (-not $env:ZHIPU_API_KEY) {
  Write-Host '未找到 ZHIPU_API_KEY（.env.local 或环境变量），将以跳过模式运行。' -ForegroundColor Yellow
}

$argList = @('scripts/ai-review.mjs')
if ($Base) { $argList += @('--base', $Base) }
if ($Staged) { $argList += '--staged' }
if ($NoFail) { $argList += @('--fail-on', 'none') }

node @argList
$code = $LASTEXITCODE

if (Test-Path 'review-report.md') {
  Write-Host "`n报告：$root\review-report.md" -ForegroundColor Cyan
}
exit $code
