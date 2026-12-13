
import type { MetadataRoute } from 'next';
import { categories, listProducts } from '@/lib/catalog';

const BASE_URL = 'https://birdelectronicsbd.com';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes = [
    '',
    '/shop',
    '/finder',
    '/guides',
    '/support',
  ];

  const products = await listProducts({ limit: 500 });

  return [
    ...staticRoutes.map((route) => ({
      url: BASE_URL + route,
      changeFrequency: 'weekly' as const,
      priority: route === '' ? 1 : 0.6,
    })),

    ...categories.map((category) => ({
      url: BASE_URL + '/category/' + category.slug,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    })),

    ...products
      .filter((product) => product.catalogStatus === 'store')
      .map((product) => ({
        url: BASE_URL + '/product/' + product.slug,
        changeFrequency: 'weekly' as const,
        priority: 0.8,
      })),
  ];
}
