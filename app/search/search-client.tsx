'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { newTabLink } from '@/lib/links';
import { formatDate } from '@/lib/format';
import type { SearchItem } from '@/lib/posts';

export default function SearchClient({ items }: { items: SearchItem[] }) {
  const [query, setQuery] = useState('');

  const keywords = useMemo(
    () => query.trim().toLowerCase().split(/\s+/).filter(Boolean),
    [query]
  );

  const results = useMemo(() => {
    if (keywords.length === 0) return [];
    return items
      .map((item) => {
        const haystack = `${item.title}\n${item.summary}\n${item.tags.join('\n')}\n${item.text}`.toLowerCase();
        const matched = keywords.every((word) => haystack.includes(word));
        if (!matched) return null;
        const firstHit = haystack.indexOf(keywords[0]);
        return { item, score: item.title.toLowerCase().includes(keywords[0]) ? 0 : 1, firstHit };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
      .sort((a, b) => a.score - b.score);
  }, [items, keywords]);

  return (
    <div className="search">
      <div className="search-field">
        <span className="search-icon" aria-hidden="true">
          ⌕
        </span>
        <input
          className="search-input"
          type="search"
          placeholder="输入关键词，例如：k8s、AI、Next.js…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          autoFocus
          aria-label="搜索文章"
        />
      </div>

      {query.trim() !== '' && (
        <p className="search-count">
          {results.length > 0 ? `找到 ${results.length} 篇文章` : '没有匹配的文章'}
        </p>
      )}

      <div className="post-list">
        {results.map(({ item }) => (
          <article className="post-item" key={item.slug}>
            <div className="post-date">{formatDate(item.date)}</div>
            <div>
              <h2>
                <Link href={`/posts/${item.slug}`} {...newTabLink}>{item.title}</Link>
              </h2>
              <p>{item.summary}</p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
