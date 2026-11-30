import { getSearchIndex } from '@/lib/posts';
import SearchClient from './search-client';

export const metadata = {
  title: '搜索'
};

export default function SearchPage() {
  const index = getSearchIndex();

  return (
    <>
      <h1 className="page-title">搜索</h1>
      <p className="page-lead">在全部 {index.length} 篇文章的标题、摘要、标签和正文中查找。</p>

      <SearchClient items={index} />
    </>
  );
}
