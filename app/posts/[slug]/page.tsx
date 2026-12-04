import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { newTabLink } from '@/lib/links';
import { formatDate, getAllPosts, getPost, getPostNeighbors } from '@/lib/posts';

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

      <div className="prose" dangerouslySetInnerHTML={{ __html: post.html }} />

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

      <Link className="back-link" href="/" {...newTabLink}>
        ← 返回首页
      </Link>
    </article>
  );
}
