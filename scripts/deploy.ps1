<#
.SYNOPSIS
  触发博客部署（Uppcoder Deploy Hook）

.DESCRIPTION
  前提：Uppcoder 面板里开启 Webhook / Auto deploy，把 hook 地址写进 .env.local：
      UPPCODER_DEPLOY_HOOK=https://...

  注意：日常发布走的是"合并 PR 到 main → GitHub Actions 调 hook"，
  这个脚本用于本机手动补一次部署。

.EXAMPLE
  .\scripts\deploy.ps1 -DryRun
  .\scripts\deploy.ps1
#>
param(
  [switch]$DryRun,
  [switch]$Force
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root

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

$branch = (git branch --show-current).Trim()
$dirty = (git status --porcelain | Measure-Object).Count

if ($branch -ne 'main' -and -not $Force) {
  throw "当前分支是 $branch，不是 main。确认要部署请加 -Force"
}
if ($dirty -gt 0) {
  Write-Host "工作区有 $dirty 处未提交改动，部署的将是远端 main 的代码，不是本地改动。" -ForegroundColor Yellow
}

$hook = $env:UPPCODER_DEPLOY_HOOK
if (-not $hook) {
  throw '缺少 UPPCODER_DEPLOY_HOOK。在 .env.local 里加一行：UPPCODER_DEPLOY_HOOK=<Uppcoder 面板里的 Webhook 地址>'
}

Write-Host "目标分支：$branch" -ForegroundColor Cyan
Write-Host "Hook：$($hook.Substring(0, [Math]::Min(48, $hook.Length)))…" -ForegroundColor Cyan

if ($DryRun) {
  Write-Host 'DryRun：未发起请求' -ForegroundColor Yellow
  exit 0
}

try {
  $resp = Invoke-WebRequest -Uri $hook -Method Post -TimeoutSec 60 -UseBasicParsing
  Write-Host "已触发部署，HTTP $($resp.StatusCode)" -ForegroundColor Green
  Write-Host '去 Uppcoder 面板看构建日志；站点域名绑定后再验证一次 RSS / sitemap 里的绝对链接。'
} catch {
  Write-Host "触发失败：$($_.Exception.Message)" -ForegroundColor Red
  exit 1
}
