import type { MetadataRoute } from 'next';
import { SITE_URL, getAllPosts } from '@/lib/posts';

export default function sitemap(): MetadataRoute.Sitemap {
  const posts = getAllPosts();
  const lastModified = posts[0]?.date ? new Date(posts[0].date) : undefined;

  return [
    { url: SITE_URL, lastModified },
    { url: `${SITE_URL}/archive`, lastModified },
    { url: `${SITE_URL}/tags`, lastModified },
    { url: `${SITE_URL}/search`, lastModified },
    { url: `${SITE_URL}/about`, lastModified },
    ...posts.map((post) => ({
      url: `${SITE_URL}/posts/${post.slug}`,
      lastModified: new Date(post.date)
    }))
  ];
}
