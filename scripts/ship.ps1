<#
.SYNOPSIS
  一条命令发版：本地 CI -> 分支 + 提交 + 推送 -> 建 PR ->（可选）等检查全绿自动合并

.DESCRIPTION
  这是给人和 AI Agent（Marvis / Claude Code 等）共用的主入口。
  合并到 main 之后 GitHub Actions 的 Deploy 工作流会自动构建并部署到腾讯云服务器（43.143.16.193），
  不需要再点任何面板。

.EXAMPLE
  .\scripts\ship.ps1 "fix: RSS 日期格式"
  .\scripts\ship.ps1 "feat: 文章页加目录" -Merge      # 检查全绿后自动合并
  .\scripts\ship.ps1 "chore: 更新依赖" -SkipCI        # 跳过本地 CI（不推荐）
#>
param(
  [Parameter(Mandatory = $true)][string]$Message,
  [string]$Branch = '',
  [string]$Base = 'main',
  [switch]$Merge,
  [switch]$SkipCI,
  [switch]$NoOpen
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root

if (-not (Test-Path '.git')) { throw "当前目录不是 git 仓库：$root" }

function Find-Gh {
  $cmd = Get-Command gh -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $fallback = 'F:\AI\gh\bin\gh.exe'
  if (Test-Path $fallback) { return $fallback }
  return $null
}

$gh = Find-Gh

# 1. 本地 CI
if (-not $SkipCI) {
  & (Join-Path $PSScriptRoot 'ci.ps1')
  if ($LASTEXITCODE -ne 0) { throw '本地 CI 没过，已中止（不会动远端）' }
}

# 2. 分支
$current = (git branch --show-current).Trim()
if (-not $Branch) {
  $Branch = if ($current -and $current -ne $Base) { $current } else { 'pr/' + (Get-Date -Format 'MMdd-HHmm') }
}
if ($current -ne $Branch) {
  git checkout -b $Branch | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "创建分支 $Branch 失败（可能已存在）" }
}

# 3. 提交
git add -A
$staged = (git diff --cached --name-only).Trim()
if (-not $staged) { throw '没有可提交的改动（工作区是干净的）' }
Write-Host "`n将提交 $((($staged -split "`n").Count)) 个文件：" -ForegroundColor Yellow
$staged -split "`n" | ForEach-Object { Write-Host "  $_" -ForegroundColor DarkGray }

git commit -m $Message | Out-Null
if ($LASTEXITCODE -ne 0) { throw '提交失败' }

# 4. 推送
git push -u origin $Branch
if ($LASTEXITCODE -ne 0) { throw '推送失败（先确认 SSH key：ssh -T git@github.com）' }
Write-Host "`n分支已推送：$Branch" -ForegroundColor Green

# 5. 建 PR
$url = ''
if ($gh) {
  $auth = (& $gh auth status 2>&1 | Out-String)
  if ($LASTEXITCODE -eq 0) {
    $body = "由 scripts/ship.ps1 自动创建。$Message"
    $pr = (& $gh pr create --base $Base --head $Branch --title $Message --body $body 2>&1 | Out-String).Trim()
    if ($LASTEXITCODE -ne 0) { throw "gh pr create 失败：$pr" }
    $url = ($pr -split "`n" | Where-Object { $_ -match '^https://github.com/' } | Select-Object -Last 1).Trim()
    Write-Host "PR 已创建：$url" -ForegroundColor Green
  } else {
    Write-Host 'gh 还没登录（gh auth login），退回浏览器方式。' -ForegroundColor Yellow
  }
}
if (-not $url) {
  $remote = (git remote get-url origin).Trim()
  if ($remote -match 'github\.com[:/]([^/]+)/(.+?)(\.git)?$') {
    $owner = $matches[1]; $repo = $matches[2] -replace '\.git$', ''
    $title = [uri]::EscapeDataString($Message)
    $url = "https://github.com/$owner/$repo/compare/$Base...${Branch}?expand=1&title=$title"
    Write-Host "手动建 PR：$url" -ForegroundColor Cyan
    if (-not $NoOpen) { Start-Process $url }
  }
}

# 6. 可选：等检查全绿后自动合并
if ($Merge) {
  if (-not $gh) { throw '没有 gh，无法自动合并；请到网页点 Squash and merge' }

  Write-Host "`n等 PR 检查上报并跑完（最长 15 分钟，Ctrl+C 可中止）…" -ForegroundColor Cyan
  $deadline = (Get-Date).AddMinutes(15)
  $checks = @()
  while ((Get-Date) -lt $deadline) {
    Start-Sleep -Seconds 10
    $raw = & $gh pr view $Branch --json statusCheckRollup 2>$null
    if ($LASTEXITCODE -ne 0) { continue }
    try { $checks = @((($raw | ConvertFrom-Json).statusCheckRollup)) } catch { $checks = @() }
    if ($checks.Count -eq 0) { continue }
    $pending = @($checks | Where-Object { $_.status -and $_.status -ne 'COMPLETED' })
    if ($pending.Count -eq 0) { break }
  }

  if ($checks.Count -eq 0) { throw '15 分钟内没有任何检查上报，PR 保留在远端，去网页看一下' }

  $checks | ForEach-Object {
    $mark = if ($_.conclusion) { "$($_.status)/$($_.conclusion)" } else { "$($_.state)" }
    Write-Host ("  {0,-30} {1}" -f $_.name, $mark) -ForegroundColor DarkGray
  }

  $bad = @($checks | Where-Object {
      $c = "$($_.conclusion)$($_.state)"
      $c -and ($c -notmatch 'SUCCESS|NEUTRAL|SKIPPED')
    })
  if ($bad.Count -gt 0) {
    throw ("检查没过，不合并：" + (($bad | ForEach-Object { $_.name }) -join '、') + "（PR 保留在远端）")
  }

  Write-Host '检查全绿，开始合并…' -ForegroundColor Cyan
  & $gh pr merge $Branch --squash --delete-branch
  if ($LASTEXITCODE -ne 0) { throw '自动合并失败，请到 PR 页面手动合并' }

  Write-Host '已合并。等 GitHub Actions 部署到腾讯云（43.143.16.193）…' -ForegroundColor Cyan
  git fetch origin main -q | Out-Null
  $sha = (git rev-parse origin/main).Trim()
  $runId = ''
  $deadline = (Get-Date).AddMinutes(5)
  while ((Get-Date) -lt $deadline -and -not $runId) {
    Start-Sleep -Seconds 5
    $raw = & $gh run list --workflow deploy.yml --branch main --limit 5 --json databaseId,headSha 2>$null
    if ($LASTEXITCODE -ne 0 -or -not $raw) { continue }
    try { $runs = @($raw | ConvertFrom-Json) } catch { continue }
    $hit = $runs | Where-Object { $_.headSha -eq $sha } | Select-Object -First 1
    if ($hit) { $runId = $hit.databaseId }
  }
  if (-not $runId) { throw '没等到 Deploy 工作流启动，去 Actions 页面看一下' }

  Write-Host "Deploy 已启动（run $runId），等它跑完…" -ForegroundColor Cyan
  & $gh run watch $runId --exit-status --interval 5 | Out-Host
  if ($LASTEXITCODE -ne 0) {
    & $gh run view $runId --log-failed 2>&1 | Select-Object -Last 30 | Out-Host
    throw 'Deploy 工作流失败，线上还是旧版本（看上面的日志）'
  }

  try {
    $r = Invoke-WebRequest -Uri 'http://43.143.16.193/' -UseBasicParsing -TimeoutSec 30
    Write-Host "线上验证：HTTP $($r.StatusCode)，$([math]::Round($r.RawContentLength/1KB)) KB" -ForegroundColor Green
  } catch {
    Write-Host "线上暂时没起来：$($_.Exception.Message)（ssh ubuntu@43.143.16.193 journalctl -u sam-blog -n 100 看日志）" -ForegroundColor Yellow
  }
} else {
  Write-Host "`n下一步：PR 检查转绿后合并（网页点 Squash and merge，或加 -Merge 让本脚本自己合并）。" -ForegroundColor DarkGray
}
