# 审查规则（Sam 的博客 / sam-blog）

这里是给 AI 审查和人工复核的**判定口径**，不是风格指南。风格偏好一律不报。

## 必须拦（blocker）

- `npm run build` 会失败的改动：App Router 的 server/client 边界写错、在客户端组件里用 Node API、`use client` 漏加。
- frontmatter 缺失或非法：`content/*.md` 必须有 `title`、`date`、`summary`、`tags`；文件名只允许小写字母、数字、连字符。
- 把密钥、token、私密地址写进会被提交的文件；把 `.env.local` 纳入版本控制。
- 引入数据库、服务端写接口或任何需要常驻后台的依赖（这个站是纯静态）。

## 应该拦（major）

- 新增页面没有 `metadata`（title/description），或 RSS / sitemap / robots 里硬编码 `localhost` 而不是读 `NEXT_PUBLIC_SITE_URL`。
- 图片走 `next/image` 但没给宽高或 remotePatterns，导致布局抖动或构建告警。
- 客户端组件里做重活（大列表全量渲染、每次渲染 new 出大对象）导致明显性能问题。
- 新增依赖却没有说明用途，或引入体积远大于收益的包。

## 可以提（minor / nit）

- `lib/` 里可复用的格式化、日期逻辑被复制到页面里。
- 可访问性：链接只有图标没有 `aria-label`，标题层级跳级。

## 不用报

- 纯格式（缩进、引号、行宽）、JSDoc/注释缺失、命名偏好、`const` vs `let` 之类。
- **审查流水线自身的运行参数**：`.github/workflows/` 与 `scripts/ai-review.mjs` 里的模型名、超时、`max_tokens`、降级顺序、账户额度等取值。这些是运维侧的配置决策，不在代码正确性范围内，不得据此判 blocker/major；只有把密钥明文写进文件才按上面的 blocker 处理。
