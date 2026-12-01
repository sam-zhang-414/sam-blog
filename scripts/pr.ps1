<#
.SYNOPSIS
  一键提 PR：建分支 → 提交 → 推送 → 打开 GitHub 创建 PR 页面

.DESCRIPTION
  推送后用手机 GitHub App 审批即可。审批通过合并到 main 才会触发部署。

.EXAMPLE
  .\scripts\pr.ps1 -Message "feat: 标签页支持多选"
  .\scripts\pr.ps1 -Message "fix: 搜索空结果" -Branch fix/search-empty
#>
param(
  [Parameter(Mandatory = $true)][string]$Message,
  [string]$Branch = '',
  [string]$Base = 'main',
  [string[]]$Path = @(),
  [switch]$NoOpen
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root

if (-not (Test-Path '.git')) { throw "当前目录不是 git 仓库：$root" }

$current = (git branch --show-current).Trim()
if (-not $Branch) {
  $Branch = if ($current -and $current -ne $Base) { $current } else { 'feat/' + (Get-Date -Format 'MMdd-HHmm') }
}
if ($current -ne $Branch) {
  git checkout -b $Branch | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "创建分支 $Branch 失败（可能已存在），用 -Branch 指定别的名字" }
}

if ($Path.Count -gt 0) {
  git add -- $Path
} else {
  git add -A
}
$staged = (git diff --cached --name-only).Trim()
if (-not $staged) { throw '没有可提交的改动（工作区是干净的）' }

$fileList = $staged -split "`n"
Write-Host "将提交 $($fileList.Count) 个文件：" -ForegroundColor Yellow
$fileList | ForEach-Object { Write-Host "  $_" -ForegroundColor DarkGray }
$untracked = (git ls-files --others --exclude-standard).Trim()
if ($untracked -and $Path.Count -eq 0) {
  Write-Host '提醒：-Path 未指定时会把上面所有改动一起提交；只想提交部分文件请用 -Path a.txt,b.txt' -ForegroundColor DarkYellow
}

git commit -m $Message | Out-Null
if ($LASTEXITCODE -ne 0) { throw '提交失败' }

git push -u origin $Branch
if ($LASTEXITCODE -ne 0) { throw '推送失败（先确认 SSH key 可用：ssh -T git@github.com）' }

$remote = (git remote get-url origin).Trim()
if ($remote -match 'github\.com[:/]([^/]+)/(.+?)(\.git)?$') {
  $owner = $matches[1]
  $repo = $matches[2] -replace '\.git$', ''
  $title = [uri]::EscapeDataString($Message)
  $url = "https://github.com/$owner/$repo/compare/$Base...${Branch}?expand=1&title=$title"
  Write-Host "`n分支已推送：$Branch" -ForegroundColor Green
  Write-Host "创建 PR：$url" -ForegroundColor Cyan
  if (-not $NoOpen) { Start-Process $url }
} else {
  Write-Host "`n分支已推送：$Branch（未能识别 GitHub 远端地址，请手动创建 PR）" -ForegroundColor Yellow
}
