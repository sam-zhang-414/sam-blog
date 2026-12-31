import type { Metadata } from 'next';
import Link from 'next/link';
import { newTabLink } from '@/lib/links';
import { BackToTop } from './back-to-top';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Sam 的 blog',
    template: '%s · Sam 的 blog'
  },
  description: '记录工程实践、AI 工具链与一些不成熟的思考。'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        <div className="read-progress" aria-hidden="true" />
        <header className="site-header">
          <div className="wrap header-inner">
            <Link className="brand" href="/" {...newTabLink}>
              Sam 的 blog
            </Link>
            <nav className="nav" aria-label="主导航">
              <Link href="/" {...newTabLink}>首页</Link>
              <Link href="/archive" {...newTabLink}>归档</Link>
              <Link href="/tags" {...newTabLink}>标签</Link>
              <Link href="/search" {...newTabLink}>搜索</Link>
              <Link href="/about" {...newTabLink}>关于</Link>
              <a href="/feed.xml" {...newTabLink}>RSS</a>
            </nav>
          </div>
        </header>
        <main>
          <div className="wrap">{children}</div>
        </main>
        <BackToTop />
        <footer className="site-footer">
          <div className="wrap footer-inner">
            <span>© {new Date().getFullYear()} Sam</span>
            <span>
              <a href="/feed.xml" {...newTabLink}>RSS 订阅</a> · 用 Next.js 构建 · 部署在 Uppcoder
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
