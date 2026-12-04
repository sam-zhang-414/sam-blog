/**
 * 全站统一的链接打开方式：所有超链接一律在新标签页打开。
 * 站内 <Link> 用 { ...newTabLink } 展开，Markdown 正文由 lib/posts.ts 的渲染器注入同样的属性。
 */
export const newTabLink = {
  target: '_blank',
  rel: 'noopener noreferrer'
} as const;
