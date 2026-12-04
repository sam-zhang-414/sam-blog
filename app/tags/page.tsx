import Link from 'next/link';
import { newTabLink } from '@/lib/links';
import { getAllTags } from '@/lib/posts';

export const metadata = {
  title: '标签'
};

export default function TagsPage() {
  const tags = getAllTags();

  return (
    <>
      <h1 className="page-title">标签</h1>
      <p className="page-lead">共 {tags.length} 个标签。</p>

      <div className="tag-cloud">
        {tags.map(({ tag, count }) => (
          <Link className="tag tag-link" href={`/tags/${tag}`} key={tag} {...newTabLink}>
            {tag} <span className="tag-count">{count}</span>
          </Link>
        ))}
      </div>
    </>
  );
}
