import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { newTabLink } from '@/lib/links';
import { formatDate, getAllPosts, getPost, getPostNeighbors, getRelatedPosts } from '@/lib/posts';
import { buildToc } from '@/lib/toc';
import { CodeCopy } from './code-copy';

type Params = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return getAllPosts().map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) return { title: '文章不存在' };
  return {
    title: post.title,
    description: post.summary
  };
}

export default async function PostPage({ params }: Params) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();
  const { prev, next } = getPostNeighbors(slug);
  const { html, items: toc } = buildToc(post.html);
  const related = getRelatedPosts(slug);

  return (
    <article>
      <header className="article-head">
        <div className="eyebrow">{post.tags.join(' · ') || 'Notes'}</div>
        <h1>{post.title}</h1>
        <div className="article-meta">
          <span>{formatDate(post.date)}</span>
          <span>{post.minutes} 分钟读完</span>
        </div>
        {post.tags.length > 0 && (
          <div className="tag-row">
            {post.tags.map((tag) => (
              <Link className="tag tag-link" href={`/tags/${tag}`} key={tag} {...newTabLink}>
                {tag}
              </Link>
            ))}
          </div>
        )}
      </header>

      {toc.length > 1 && (
        <nav className="post-toc" aria-label="文章目录">
          <div className="post-toc-title">目录</div>
          <ol>
            {toc.map((item) => (
              <li key={item.id} className={item.level === 3 ? 'toc-h3' : undefined}>
                <a href={`#${item.id}`}>{item.text}</a>
              </li>
            ))}
          </ol>
        </nav>
      )}

      <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />
      <CodeCopy />

      <nav className="post-neighbor" aria-label="相邻文章">
        {prev ? (
          <Link className="neighbor prev" href={`/posts/${prev.slug}`} {...newTabLink}>
            <span className="neighbor-label">← 上一篇</span>
            <span className="neighbor-title">{prev.title}</span>
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link className="neighbor next" href={`/posts/${next.slug}`} {...newTabLink}>
            <span className="neighbor-label">下一篇 →</span>
            <span className="neighbor-title">{next.title}</span>
          </Link>
        ) : (
          <span />
        )}
      </nav>

      {related.length > 0 && (
        <section className="related" aria-label="相关文章">
          <div className="section-label">相关文章</div>
          <ul className="related-list">
            {related.map((item) => (
              <li key={item.slug}>
                <Link href={`/posts/${item.slug}`} {...newTabLink}>
                  <span className="related-title">{item.title}</span>
                  <span className="related-meta">{formatDate(item.date)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Link className="back-link" href="/" {...newTabLink}>
        ← 返回首页
      </Link>
    </article>
  );
}
