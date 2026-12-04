import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { newTabLink } from '@/lib/links';
import { formatDate, getAllPosts, getPostsByTag } from '@/lib/posts';

type Params = { params: Promise<{ tag: string }> };

export function generateStaticParams() {
  return getAllPosts().flatMap((post) => post.tags.map((tag) => ({ tag: encodeURIComponent(tag) })));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { tag } = await params;
  const decoded = decodeURIComponent(tag);
  return { title: `标签：${decoded}` };
}

export default async function TagPage({ params }: Params) {
  const { tag } = await params;
  const decoded = decodeURIComponent(tag);
  const posts = getPostsByTag(decoded);
  if (posts.length === 0) notFound();

  return (
    <>
      <h1 className="page-title">
        标签：<span className="accent">{decoded}</span>
      </h1>
      <p className="page-lead">共 {posts.length} 篇。</p>

      <div className="post-list">
        {posts.map((post) => (
          <article className="post-item" key={post.slug}>
            <div className="post-date">{formatDate(post.date)}</div>
            <div>
              <h2>
                <Link href={`/posts/${post.slug}`} {...newTabLink}>{post.title}</Link>
              </h2>
              <p>{post.summary}</p>
            </div>
          </article>
        ))}
      </div>

      <Link className="back-link" href="/tags" {...newTabLink}>
        ← 全部标签
      </Link>
    </>
  );
}
