import type { MetadataRoute } from 'next';
import { getCatalogProducts } from '@/lib/catalog-server';
import { journalPosts, policies } from '@/lib/content';
import { siteUrl } from '@/lib/config';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = siteUrl.replace(/\/$/, '');
  const products = await getCatalogProducts();
  const staticPages: Array<[string, MetadataRoute.Sitemap[number]['changeFrequency'], number]> = [
    ['/shop', 'daily', 0.9],
    ['/women', 'daily', 0.8],
    ['/men', 'daily', 0.8],
    ['/kids', 'weekly', 0.8],
    ['/kids/boys', 'daily', 0.7],
    ['/kids/girls', 'daily', 0.7],
    ['/kids/unisex-kids', 'daily', 0.7],
    ['/collections', 'weekly', 0.7],
    ['/new-arrivals', 'daily', 0.8],
    ['/journal', 'weekly', 0.7],
    ['/about', 'monthly', 0.6],
    ['/faq', 'monthly', 0.6],
    ['/size-guide', 'monthly', 0.5],
    ['/contact', 'monthly', 0.5],
    ['/policies', 'yearly', 0.4],
  ];

  return [
    { url: baseUrl, changeFrequency: 'weekly', priority: 1 },
    ...staticPages.map(([path, changeFrequency, priority]) => ({
      url: `${baseUrl}${path}`,
      changeFrequency,
      priority,
    })),
    ...Object.keys(policies).map((slug) => ({
      url: `${baseUrl}/policies/${slug}`,
      changeFrequency: 'yearly' as const,
      priority: 0.3,
    })),
    ...journalPosts.map((post) => ({
      url: `${baseUrl}/journal/${post.slug}`,
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    })),
    ...products.map((product) => ({
      url: `${baseUrl}/products/${product.slug}`,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    })),
  ];
}
