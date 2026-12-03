<#
.SYNOPSIS
  一条命令发版：本地 CI -> 分支 + 提交 + 推送 -> 建 PR ->（可选）等检查全绿自动合并

.DESCRIPTION
  这是给人和 AI Agent（Marvis / Claude Code 等）共用的主入口。
  合并到 main 之后 Cloudzyro 会自动构建新版本上线，不需要再点任何面板。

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
  Write-Host "`n等 PR 检查跑完（Ctrl+C 可中止）…" -ForegroundColor Cyan
  & $gh pr checks $Branch --watch
  Write-Host '检查完成，开始合并…' -ForegroundColor Cyan
  & $gh pr merge $Branch --squash --delete-branch
  if ($LASTEXITCODE -ne 0) { throw '自动合并失败，请到 PR 页面手动合并' }
  Write-Host '已合并到 main，Cloudzyro 会在 1-2 分钟内自动构建上线。' -ForegroundColor Green
} else {
  Write-Host "`n下一步：PR 检查转绿后合并（网页点 Squash and merge，或加 -Merge 让本脚本自己合并）。" -ForegroundColor DarkGray
}
