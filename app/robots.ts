import { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/seo/site-url';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/articles/', '/category/', '/market-intelligence', '/realty-stocks', '/trending', '/llms.txt', '/feed.xml'],
        disallow: ['/admin', '/admin/*', '/api/*', '/search?*'],
      },
    ],
    sitemap: [`${baseUrl}/sitemap.xml`, `${baseUrl}/news-sitemap.xml`],
    host: baseUrl,
  };
}
