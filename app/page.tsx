import { formatDate, getAllPosts, getAllTags } from '@/lib/posts';
import { HomePostList } from './home-post-list';

export default function HomePage() {
  const posts = getAllPosts();
  const tags = getAllTags();
  const latest = posts[0];

  return (
    <>
      <section className="hero">
        <div className="eyebrow">Notes · Code · AI</div>
        <h1>
          把踩过的坑，
          <br />
          写成能复用的路。
        </h1>
        <p>工程实践、AI 工具链、以及一些还没想清楚的判断。更新不固定，但每篇都尽量能落地。</p>
        <div className="hero-meta">
          <span>
            <strong>{posts.length}</strong> 篇文章
          </span>
          <span>
            <strong>{tags.length}</strong> 个标签
          </span>
          {latest && <span>最近更新 {formatDate(latest.date)}</span>}
        </div>
      </section>

      <div className="section-label">全部文章</div>

      <HomePostList posts={posts} />
    </>
  );
}
