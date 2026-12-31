import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { marked, type Tokens } from 'marked';
import { formatDate } from './format';

export { formatDate };

export type PostMeta = {
  slug: string;
  title: string;
  date: string;
  summary: string;
  tags: string[];
  minutes: number;
};

export type Post = PostMeta & { html: string };

const contentDir = path.join(process.cwd(), 'content');

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

if (!siteUrl) {
  throw new Error('缺少环境变量 NEXT_PUBLIC_SITE_URL：RSS / sitemap / robots 需要站点绝对地址，请在 .env.production 中配置');
}

export const SITE_URL = siteUrl.replace(/\/$/, '');

/** 属性值转义，避免文章里的链接文本带引号时破坏 HTML 结构 */
function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * 正文 Markdown 渲染器：所有 <a> 一律带 target="_blank" + rel="noopener noreferrer"。
 * 站内相对链接与站外绝对链接统一处理，文章里不用手写 target。
 */
const markedRenderer = new marked.Renderer();

markedRenderer.link = function (this: InstanceType<typeof marked.Renderer>, token: Tokens.Link): string {
  const text = this.parser ? this.parser.parseInline(token.tokens) : token.text;
  const titleAttr = token.title ? ` title="${escapeAttr(token.title)}"` : '';
  return `<a href="${escapeAttr(token.href)}"${titleAttr} target="_blank" rel="noopener noreferrer">${text}</a>`;
};

function normalizeDate(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const text = String(value ?? '');
  const match = text.match(/\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : text;
}

function readPostFile(fileName: string): Post {
  const slug = fileName.replace(/\.md$/, '');
  const raw = fs.readFileSync(path.join(contentDir, fileName), 'utf8');
  const { data, content } = matter(raw);
  const plain = content.replace(/```[\s\S]*?```/g, '').replace(/[#>*_`\-]/g, '');
  const minutes = Math.max(1, Math.round(plain.replace(/\s/g, '').length / 400));

  return {
    slug,
    title: String(data.title ?? slug),
    date: normalizeDate(data.date),
    summary: String(data.summary ?? ''),
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    minutes,
    html: marked.parse(content, { async: false, renderer: markedRenderer }) as string
  };
}

export function getAllPosts(): PostMeta[] {
  if (!fs.existsSync(contentDir)) return [];
  return fs
    .readdirSync(contentDir)
    .filter((name) => name.endsWith('.md'))
    .map((name) => {
      const { html: _html, ...meta } = readPostFile(name);
      return meta;
    })
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

export function getPost(slug: string): Post | null {
  const fileName = `${slug}.md`;
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  if (!fs.existsSync(path.join(contentDir, fileName))) return null;
  return readPostFile(fileName);
}

export function getAllTags(): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const post of getAllPosts()) {
    for (const tag of post.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export function getPostsByTag(tag: string): PostMeta[] {
  return getAllPosts().filter((post) => post.tags.includes(tag));
}

export function getPostNeighbors(slug: string): { prev: PostMeta | null; next: PostMeta | null } {
  const posts = getAllPosts();
  const index = posts.findIndex((post) => post.slug === slug);
  if (index === -1) return { prev: null, next: null };
  return {
    prev: index > 0 ? posts[index - 1] : null,
    next: index < posts.length - 1 ? posts[index + 1] : null
  };
}

export function getRelatedPosts(slug: string, limit = 3): PostMeta[] {
  const posts = getAllPosts();
  const current = posts.find((post) => post.slug === slug);
  if (!current || current.tags.length === 0) return [];

  return posts
    .filter((post) => post.slug !== slug)
    .map((post) => ({
      post,
      shared: post.tags.filter((tag) => current.tags.includes(tag)).length
    }))
    .filter((entry) => entry.shared > 0)
    .sort((a, b) => b.shared - a.shared || (a.post.date < b.post.date ? 1 : -1))
    .slice(0, limit)
    .map((entry) => entry.post);
}

export type SearchItem = {
  slug: string;
  title: string;
  date: string;
  summary: string;
  tags: string[];
  text: string;
};

export function getSearchIndex(): SearchItem[] {
  if (!fs.existsSync(contentDir)) return [];
  return fs
    .readdirSync(contentDir)
    .filter((name) => name.endsWith('.md'))
    .map((name) => {
      const raw = fs.readFileSync(path.join(contentDir, name), 'utf8');
      const { data, content } = matter(raw);
      const text = content
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/[#>*_`\[\]()!]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      return {
        slug: name.replace(/\.md$/, ''),
        title: String(data.title ?? ''),
        date: normalizeDate(data.date),
        summary: String(data.summary ?? ''),
        tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
        text
      };
    })
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

