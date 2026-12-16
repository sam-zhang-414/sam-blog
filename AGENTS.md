# AGENTS.md — sam-blog（Sam 的博客）

给 AI 助手（Marvis / Claude Code / Codex 等）和实习生看的作业说明书。**动手前先读完 Git 状态和本文件。**

## 1. 这是什么

Next.js App Router 的纯静态博客。文章是仓库里的 Markdown（`content/*.md`），构建时生成页面，**没有数据库、没有后台、没有服务端写接口**。

- 本地目录：`E:\sam-blog`
- 远端：`git@github.com:sam-zhang-414/sam-blog.git`（默认分支 `main`）
- Node：22（`npm run build` 必须在本机可复现）
- 部署：腾讯云轻量应用服务器 Ubuntu 24.04（`ubuntu@43.143.16.193`，站点目录 `/opt/sam-blog`，systemd 服务 `sam-blog`，监听 80）→ <http://43.143.16.193>。**合并到 main 后 GitHub Actions 的 `Deploy` 工作流自动 rsync 源码到服务器、在服务器上 build 并重启服务**，约 2 分钟。本机 Jenkins 的 `sam-blog-deploy` job 也每 5 分钟轮询 main，会做同样的云端部署（外加本机 Docker 3000 端口部署），两条通道互为备份。旧站 <https://samblog.cloudzyro.app> 的 GitHub App 还连着，合并后也会构建，但验收以腾讯云 IP 为准；不要手动上传/改服务器文件

## 2. 常用命令

```powershell
npm run dev:hot        # 本地热更新，http://localhost:3000
npm run build          # 生产构建（提交前必跑）
.\scripts\ci.ps1       # 本地 CI：typecheck + build，等于 GitHub Actions 那两步
.\scripts\ship.ps1 "fix: xxx"           # 一条命令：CI → 分支 → 提交 → 推送 → 建 PR
.\scripts\ship.ps1 "fix: xxx" -Merge    # 再加上：等检查全绿 → 自动合并（合并即上线）
.\scripts\pr.ps1 -Message "feat: xxx"   # 没有 gh 时的退路：推送后打开建 PR 页面
gh pr list / gh pr checks / gh run list  # gh CLI 在 F:\AI\gh\bin，已加 PATH
gh run list --workflow deploy.yml        # 看部署记录；gh run view <id> --log-failed 看失败日志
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
   ↓  .\scripts\ci.ps1 自测（typecheck + build）
提 PR（.\scripts\ship.ps1 "fix: xxx"）
   ↓  GitHub Actions 自动跑：CI（typecheck + build）+ AI Review 评论 + Env Guard
审核（手机 GitHub App / 网页点 Approve，或 gh pr merge）
   ↓  合并到 main（Squash merge）
部署（GitHub Actions `Deploy` 工作流：rsync 源码到 /opt/sam-blog → 服务器上 npm ci + build → 重启 sam-blog，约 2 分钟）
   ↓  验证：http://43.143.16.193 与 /feed.xml（<link> 应为 http://43.143.16.193）
```

### 全自动模式（一条命令）

```powershell
.\scripts\ship.ps1 "fix: xxx" -Merge
```

本地 CI → 建分支 → 提交 → 推送 → `gh pr create` → `gh pr checks --watch` → `gh pr merge --squash` → 等 Deploy 工作流跑完 → 验证 http://43.143.16.193。中间不点网页。

### 手机审核怎么做（3 步）

1. 手机装 GitHub App，登录 `sam-zhang-414`，通知里打开这个 PR。
2. 看两处：**AI Review 的评论**（有没有 blocker）、**CI 是否绿**。
3. 点 **Files changed → Review changes → Approve → Merge pull request**。合并即上线，不用再回任何面板。

> 手机端只做"看结论 + 点批准"，不做代码修改。要改还是回电脑。

## 5. 密钥纪律

- 密钥只放 `.env.local`（已忽略）或 GitHub → Settings → Secrets。
- 需要的 Secret：`ZHIPU_API_KEY`（AI 审查）、`DEPLOY_SSH_KEY`（Deploy 工作流登录腾讯云服务器的 SSH 私钥，对应服务器 `ubuntu` 用户的 authorized_keys）；Variable：`SITE_URL`（当前 `http://43.143.16.193`，Deploy 构建时用它覆盖 `NEXT_PUBLIC_SITE_URL`）。
- 本机 Jenkins 的云端部署用 Jenkins 凭据 `sam-cloud-ssh`（SSH 用户名+私钥，同样对应服务器 `ubuntu` 用户），流水线定义在仓库外 `F:\Jenkins\home\ci\sam-blog-deploy.groovy`。
- 任何密钥、token、hook 地址**不得**写进代码、README、commit message、PR 描述。

## 6. 别做的事

- 不要引入数据库 / 服务端 API / 鉴权后台——这是静态站，加了就偏离定位。
- 不要为了过构建去改 `next.config.ts` 里的 `ignoreBuildErrors` 之类开关。
- 不要动 `content/` 里别人写的文章去"顺手优化"。
