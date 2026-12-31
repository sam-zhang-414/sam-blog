'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { newTabLink } from '@/lib/links';
import { formatDate } from '@/lib/format';
import type { PostMeta } from '@/lib/posts';

type HomePostListProps = {
  posts: PostMeta[];
};

export function HomePostList({ posts }: HomePostListProps) {
  const [activeTag, setActiveTag] = useState<string | null>(null);

  const tags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const post of posts) {
      for (const tag of post.tags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([tag, count]) => ({ tag, count }));
  }, [posts]);

  const visible = activeTag ? posts.filter((post) => post.tags.includes(activeTag)) : posts;

  return (
    <>
      {tags.length > 0 && (
        <div className="post-filter" role="group" aria-label="按标签筛选文章">
          <button
            className="filter-chip"
            type="button"
            data-active={activeTag === null}
            aria-pressed={activeTag === null}
            onClick={() => setActiveTag(null)}
          >
            全部<em>{posts.length}</em>
          </button>
          {tags.map(({ tag, count }) => (
            <button
              className="filter-chip"
              type="button"
              key={tag}
              data-active={activeTag === tag}
              aria-pressed={activeTag === tag}
              onClick={() => setActiveTag((current) => (current === tag ? null : tag))}
            >
              {tag}
              <em>{count}</em>
            </button>
          ))}
        </div>
      )}

      <section className="post-list" aria-label="文章列表">
        {visible.map((post) => (
          <article className="post-item" key={post.slug}>
            <div className="post-date">
              <span>{formatDate(post.date)}</span>
              <span className="post-minutes">{post.minutes} 分钟</span>
            </div>
            <div>
              <h2>
                <Link href={`/posts/${post.slug}`} {...newTabLink}>{post.title}</Link>
              </h2>
              <p>{post.summary}</p>
              {post.tags.length > 0 && (
                <div className="tag-row">
                  {post.tags.map((tag) => (
                    <Link className="tag tag-link" href={`/tags/${tag}`} key={tag} {...newTabLink}>
                      {tag}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </article>
        ))}
      </section>

      {visible.length === 0 && <p className="post-empty">这个标签下还没有文章。</p>}
    </>
  );
}
