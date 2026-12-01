# Sam 的博客

![首页预览](docs/preview-home.png)

一个用 Next.js 构建的静态博客：文章是仓库里的 Markdown，构建时生成页面，没有数据库和后台。

## 本地开发

```bash
npm install
npm run dev:hot    # 本地热更新开发，http://localhost:3000
npm run build      # 生产构建
npm run dev        # 生产模式（build + start；Uppcoder 等托管平台默认跑这个）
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

## CI

推送到 `main` 会触发 GitHub Actions：`npm ci` → `npm run build`。构建失败会在 Actions 页标红，不会影响线上。

## 部署到 Uppcoder

线上 stack：`sam-blog`（Next.js 组件）。部署方式是面板上 Next.js 卡片里的 **`Pull`** 按钮——它执行 `git pull` + 重新构建 + 重启。这个平台**没有 Deploy Hook，也不监听 push**，所有自动部署相关的配置（`UPPCODER_DEPLOY_HOOK`、`deploy-uppcoder.yml`）对它无效，可以忽略。

### 每次 Pull 之前：先清 `.next`

平台是干净拉取，仓库文件会被重置，但容器里的 `.next` 和缓存会留下。免费配额只有 2 GB，`.next` 不清掉很容易在下一次构建时报 `ENOSPC: no space left on device`。

打开 stack 页 → Next.js 卡片里的 **`Terminal`**（点该行右侧的 ↗ 图标），一条一条执行：

```bash
cd ~/app
```

```bash
rm -rf .next
```

```bash
df -h /        # 确认可用空间够几百 MB
```

然后回面板点 **`Pull`**，等构建完成（1～3 分钟），打开首页确认能访问。

> 删掉 `.next` 后站点会短暂 500，属于正常现象，`Pull` 构建完自动恢复。

### 站点绝对地址

`NEXT_PUBLIC_SITE_URL` 由仓库里的 `.env.production` 提供（当前是 `https://uz4krxil-next-js-sam-blog.apps-1.websson.cloud`）。换域名时改这个文件一行，重新部署即可。

**不要只写在容器里的 `.env.local`**：平台干净拉取会清掉未跟踪文件，变量丢失后 RSS / sitemap 会退回 `localhost:3000`。

验证：浏览器打开 `/feed.xml`，`<link>` 应该是真实域名；`/robots.txt` 的 `Sitemap:` 同理。

### 空间不够时的额外清理

```bash
rm -rf ~/.npm ~/.cache        # 通常能再回收 100～300 MB
```

- 不要在容器里手工 `npm install`，依赖变更走本地提交 + `Pull`
- 配额长期不够就升 Launch 计划（€5/月，附带自定义域名）

## 发布流程

```powershell
.\scripts\review.ps1                              # 本地 AI 审查，先修掉 blocker
.\scripts\pr.ps1 -Message "post: 新文章标题" -Path content/my-post.md
# 手机上：GitHub App 看 AI 审查评论 + CI 绿灯 → Approve → Squash and merge
```

合并后回 Uppcoder：清 `.next` → 点 `Pull`。
