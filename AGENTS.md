# AGENTS.md — sam-blog（Sam 的博客）

给 AI 助手（Marvis / Claude Code / Codex 等）和实习生看的作业说明书。**动手前先读完 Git 状态和本文件。**

## 1. 这是什么

Next.js App Router 的纯静态博客。文章是仓库里的 Markdown（`content/*.md`），构建时生成页面，**没有数据库、没有后台、没有服务端写接口**。

- 本地目录：`E:\sam-blog`
- 远端：`git@github.com:sam-zhang-414/sam-blog.git`（默认分支 `main`）
- Node：22（`npm run build` 必须在本机可复现）
- 部署：Uppcoder，构建命令 `npm ci && npm run build`，启动 `npm start`

## 2. 常用命令

```powershell
npm run dev:hot        # 本地热更新，http://localhost:3000
npm run build          # 生产构建（提交前必跑）
.\scripts\review.ps1   # 本地 AI 审查，产出 review-report.md
.\scripts\pr.ps1 -Message "feat: xxx"   # 建分支 → 提交 → 推送 → 打开 PR 页面
.\scripts\deploy.ps1   # 手动触发一次 Uppcoder 部署（应急用）
```

## 3. 改动规矩

- **不直接 push main**：一律分支 + PR。
- 分支命名：`feat/…`、`fix/…`、`content/…`（写文章用 `content/`）。
- 提交信息：`feat:` / `fix:` / `post:` / `chore:` + 一句中文说明。
- 新增页面必须 `export metadata`；绝对链接只读 `NEXT_PUBLIC_SITE_URL`，不要硬编码域名。
- 文章 frontmatter：`title`、`date`、`summary`、`tags` 四项齐全；文件名小写 + 连字符。
- 提交前 `npm run build` 必须过；`review-report.md` 里出现 blocker 不许提 PR。

## 4. 流水线：开发 → 审核 → 部署

```
开发（本地分支）
   ↓  跑 .\scripts\review.ps1，修掉 blocker
提 PR（.\scripts\pr.ps1）
   ↓  GitHub Actions 自动跑：CI 构建 + AI Review 评论到 PR
审核（手机 GitHub App 或电脑网页点 Approve）
   ↓  合并到 main（Squash merge）
部署（CI 成功后 Deploy 工作流调 Uppcoder hook）
```

### 手机审核怎么做（3 步）

1. 手机装 GitHub App，登录 `sam-zhang-414`，通知里打开这个 PR。
2. 看两处：**AI Review 的评论**（有没有 blocker）、**CI 是否绿**。
3. 点 **Files changed → Review changes → Approve → Merge pull request**。合并后部署自动触发，构建结果在 Actions 的 `Deploy (Uppcoder)` 里看。

> 手机端只做"看结论 + 点批准"，不做代码修改。要改还是回电脑。

## 5. 密钥纪律

- 密钥只放 `.env.local`（已忽略）或 GitHub → Settings → Secrets。
- 需要的 Secret：`ZHIPU_API_KEY`（AI 审查）、`UPPCODER_DEPLOY_HOOK`（部署）。
- 任何密钥、token、hook 地址**不得**写进代码、README、commit message、PR 描述。

## 6. 别做的事

- 不要引入数据库 / 服务端 API / 鉴权后台——这是静态站，加了就偏离定位。
- 不要为了过构建去改 `next.config.ts` 里的 `ignoreBuildErrors` 之类开关。
- 不要动 `content/` 里别人写的文章去"顺手优化"。
