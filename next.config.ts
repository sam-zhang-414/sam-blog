import type { NextConfig } from 'next';

const htmlCacheControl = 'public, max-age=0, s-maxage=60, stale-while-revalidate=300';

const htmlRoutes = ['/', '/archive', '/tags', '/tags/:tag', '/search', '/about', '/posts/:slug'];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    unoptimized: true
  },
  async headers() {
    return htmlRoutes.map((source) => ({
      source,
      headers: [{ key: 'Cache-Control', value: htmlCacheControl }]
    }));
  }
};

export default nextConfig;
