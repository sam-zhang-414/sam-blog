# Sam 的博客

![首页预览](docs/preview-home.png)

一个用 Next.js 构建的静态博客：文章是仓库里的 Markdown，构建时生成页面，没有数据库和后台。

## 本地开发

```bash
npm install
npm run dev:hot    # 本地热更新开发，http://localhost:3000
npm run build      # 生产构建
npm run dev        # 生产模式（build + start；Cloudzyro 等托管平台默认跑这个）
npm start          # 已有构建产物时的生产启动
```

需要 Node 20.9+，推荐 22。

## 写一篇新文章

在 `content/` 下新建 `my-post.md`：

```markdown
---
title: 文章标题
date: 2026-12-01
summary: 一句话摘要，会显示在列表里
tags: [工程, AI]
---

正文用 Markdown 写。
```

文件名就是 URL：`/posts/my-post`。文件名只允许小写字母、数字和连字符。

## 目录结构

```
app/               页面（App Router）
  page.tsx         首页
  posts/[slug]/    文章详情
  archive/         归档
  tags/            标签页与标签聚合
  search/          全文搜索（客户端，静态索引）
  feed.xml         RSS 订阅
  sitemap.ts       sitemap.xml
  robots.ts        robots.txt
  about/           关于
content/           Markdown 文章
lib/posts.ts       读取与渲染文章
lib/format.ts      日期格式化（可安全用于客户端组件）
.github/workflows/ CI 门禁 + Deploy 部署
```

## RSS 与站点地址

RSS、sitemap 和 robots.txt 的绝对地址来自 `NEXT_PUBLIC_SITE_URL`。本地开发用 `.env.local` 覆盖成 `http://localhost:3000`；PR 的 CI 用仓库里的 `.env.production`；部署到腾讯云时，`Deploy` 工作流用仓库变量 `SITE_URL`（当前 `http://43.143.16.193`）覆盖它。换域名时改 `SITE_URL` 并重跑 Deploy（`.env.production` 与服务器上的 `.env.production` 也一并改）。

> 不要把站点地址写在托管平台容器里的 `.env.local`：平台重新部署是干净拉取，未跟踪文件会被清掉，链接会退回 `localhost`。

## CI（PR 门禁）

开 PR 会触发三个 workflow，全绿才可以合：

| workflow | 干什么 |
| --- | --- |
| `ci.yml` | `npm ci` → `npm run typecheck` → `npm run build` |
| `ai-review.yml` | 调 GLM 审这次 diff，把结论评论到 PR |
| `env-guard.yml` | 改到 `.env.production` 时校验里面只有公开变量 |

`main` 上不再重复跑 CI —— 门禁前移到 PR 阶段，main 只负责上线。

本地等价物：`.\scripts\ci.ps1`（typecheck + build，几十秒）。

## 部署（腾讯云服务器，全自动）

线上站点：<http://43.143.16.193>。腾讯云轻量应用服务器，Ubuntu 24.04，2核2G / 40G，试用机（2027-01-16 到期）。

合并到 main 后，GitHub Actions 的 `Deploy` 工作流（`.github/workflows/deploy.yml`）自动上线，约 2 分钟：

```text
merge to main  →  Deploy workflow：npm ci + typecheck + build（质量门禁）
               →  rsync 只传源码到 /opt/sam-blog（约几百 KB，保留服务器上的 .next / node_modules / .env.production）
               →  服务器上 npm ci + npm run build + systemctl restart sam-blog
               →  验证首页 200 与 /feed.xml 的 <link>
```

> runner 在境外，到腾讯云上海的上传带宽很小（几十 KB/s），所以不在 runner 上传构建产物，只传源码、在服务器上构建。

本机 Jenkins（Docker 容器 `jenkins`，<http://localhost:8080>，job `sam-blog-deploy`）是并行的第二条自动部署通道：每 5 分钟轮询 main，流程为「拉取 main → Docker 镜像 → 部署本机 3000 端口 → 冒烟验证 → rsync 源码到 /opt/sam-blog → 服务器上 npm ci + build + systemctl restart sam-blog → 冒烟验证（云端）」。流水线脚本在仓库外 `F:\Jenkins\home\ci\sam-blog-deploy.groovy`，云端 SSH 凭据是 Jenkins 里的 `sam-cloud-ssh`（用户名 `ubuntu` + 专用部署密钥）。

### 上线相关的几个事实

- **服务器**：`ubuntu@43.143.16.193`，站点目录 `/opt/sam-blog`，systemd 服务 `sam-blog`（开机自启、异常自动重启），监听 80 端口；控制台防火墙已放行 TCP 22 / 80 / 443。
- **登录**：控制台密钥 `sam_pc`（对应本机 `~/.ssh/id_ed25519`）；GitHub Actions 用专用部署密钥（secret `DEPLOY_SSH_KEY`，私钥只在 GitHub，不在仓库里）；本机 Jenkins 有独立的 SSH 凭据 `sam-cloud-ssh`（用户名 `ubuntu` + 专用私钥，私钥只在 Jenkins 凭据库）。
- **看部署**：`gh run list --workflow deploy.yml`、`gh run view <id> --log-failed`；服务器日志：`ssh ubuntu@43.143.16.193 journalctl -u sam-blog -n 100`。
- **构建失败不影响线上**：Deploy 在 build / 上传 / 重启任一步失败即中止，旧版本继续服务。
- **版本**：`ssh ubuntu@43.143.16.193 cat /opt/sam-blog/.next/BUILD_ID`。
- **旧站**：Cloudzyro 的 GitHub App 还连着仓库，合并后 <https://samblog.cloudzyro.app> 也会继续构建，验收以腾讯云 IP 为准。

## 发布流程

```powershell
# 一条命令：本地 CI → 建分支 → 提交 → 推送 → 建 PR
.\scripts\ship.ps1 "post: 新文章标题"

# 连检查和合并也交给它：全绿后自动 squash 合并，合并后 Deploy 工作流自动上线并验证
.\scripts\ship.ps1 "fix: 修个 bug" -Merge
```

没有 gh 时的退路（推送完打开建 PR 页面，手动点）：

```powershell
.\scripts\pr.ps1 -Message "post: 新文章标题" -Path content/my-post.md
```

## 本机工具

- `gh` CLI：`F:\AI\gh\bin`（已加进 PATH）。`gh pr list` / `gh pr checks` / `gh pr merge` / `gh run list` 直接用。
- 登录态存在 Windows 凭据管理器里；换账号用 `gh auth login`。

