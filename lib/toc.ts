export type TocItem = {
  id: string;
  text: string;
  level: 2 | 3;
};

const headingPattern = /<h([23])([^>]*)>([\s\S]*?)<\/h\1>/g;

/**
 * 给正文的 h2 / h3 补上锚点 id，并顺带抽出目录条目。
 * 已有 id 的标题直接复用，避免生成重复锚点。
 */
export function buildToc(html: string): { html: string; items: TocItem[] } {
  const items: TocItem[] = [];

  const withIds = html.replace(headingPattern, (match, level: string, attrs: string, inner: string) => {
    const text = inner.replace(/<[^>]+>/g, '').trim();
    if (!text) return match;

    const existing = /\bid="([^"]+)"/.exec(attrs)?.[1];
    const id = existing ?? `section-${items.length + 1}`;
    items.push({ id, text, level: level === '3' ? 3 : 2 });

    if (existing) return match;
    return `<h${level}${attrs} id="${id}">${inner}</h${level}>`;
  });

  return { html: withIds, items };
}
