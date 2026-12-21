const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.looperleap.com';

export default function robots() {
  return {
    rules: [{
      userAgent: '*',
      allow: '/',
      // Private application pages carry noindex metadata so crawlers can
      // observe the directive. Only API endpoints are blocked at robots level.
      disallow: ['/api/'],
    }],
    sitemap: [
      new URL('/sitemap.xml', siteUrl).toString(),
      new URL('/product-sitemap/1.xml', siteUrl).toString(),
      new URL('/product-sitemap/2.xml', siteUrl).toString(),
    ],
    host: siteUrl,
  };
}
