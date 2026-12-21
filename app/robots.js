const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.looperleap.com';

export default function robots() {
  return {
    rules: [{
      userAgent: '*',
      allow: '/',
      disallow: [
        '/admin',
        '/api/',
        '/account',
        '/cart',
        '/checkout',
        '/wishlist',
        '/track-order',
        '/order-confirmation',
      ],
    }],
    sitemap: [
      new URL('/sitemap.xml', siteUrl).toString(),
      new URL('/product-sitemap/1.xml', siteUrl).toString(),
      new URL('/product-sitemap/2.xml', siteUrl).toString(),
    ],
    host: siteUrl,
  };
}
