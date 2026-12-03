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
.github/workflows/ CI（npm ci + next build）
```

## RSS 与站点地址

RSS、sitemap 和 robots.txt 的绝对地址来自 `NEXT_PUBLIC_SITE_URL`。生产环境由仓库里的 `.env.production` 提供（只放公开地址），换域名时改那个文件并重新部署即可；本地开发用 `.env.local` 覆盖成 `http://localhost:3000`。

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

## 部署（Cloudzyro，全自动）

线上站点：`samblog` → <https://samblog.cloudzyro.app>，Launch 计划（$0，512MB / 1 CPU，无持久磁盘，闲置 1 小时休眠，保留最近 5 个版本）。

仓库已经通过 GitHub App `Cloudzyro Orbit` 连上，**合并到 main 就自动构建上线**，约 1～2 分钟：

```text
merge to main  →  Cloudzyro 拉代码 + build  →  新版本 Live
```

没有 Deploy Hook，也不需要点面板 Pull。旧的 `UPPCODER_DEPLOY_HOOK`、`deploy-uppcoder.yml`、`scripts/deploy.ps1` 都已经删掉了。

### 上线相关的几个事实

- **构建失败不影响线上**：旧版本继续服务，失败详情在 Versions 里那一条的日志里。
- **版本与回滚**：`console.cloudzyro.com` → workspace `samblog` → site → `Versions`，最近 5 个版本随时可回滚。
- **环境变量**：面板 `Environment` 里配 `NEXT_PUBLIC_SITE_URL`（Build and runtime）。仓库里的 `.env.production` 同名变量给本地和 CI 用，两边必须一致；改域名时两处一起改。
- **搜索引擎**：新站默认 Hidden from search，要收录去 `Settings` 打开。

### 站点绝对地址

`NEXT_PUBLIC_SITE_URL` 由 `.env.production` 提供（当前 `https://samblog.cloudzyro.app`）。验证：打开 `/feed.xml`，`<link>` 应该是真实域名；`/robots.txt` 的 `Sitemap:` 同理。

## 发布流程

```powershell
# 一条命令：本地 CI → 建分支 → 提交 → 推送 → 建 PR
.\scripts\ship.ps1 "post: 新文章标题"

# 连检查和合并也交给它：全绿后自动 squash 合并，合并后 Cloudzyro 自动上线
.\scripts\ship.ps1 "fix: 修个 bug" -Merge
```

没有 gh 时的退路（推送完打开建 PR 页面，手动点）：

```powershell
.\scripts\pr.ps1 -Message "post: 新文章标题" -Path content/my-post.md
```

## 本机工具

- `gh` CLI：`F:\AI\gh\bin`（已加进 PATH）。`gh pr list` / `gh pr checks` / `gh pr merge` / `gh run list` 直接用。
- 登录态存在 Windows 凭据管理器里；换账号用 `gh auth login`。

