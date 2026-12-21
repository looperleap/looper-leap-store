const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.looperleap.com';

export default function sitemap() {
  const updated = new Date();
  const paths = [
    '',
    '/shop',
    '/policies/terms',
    '/policies/privacy',
    '/policies/shipping',
    '/policies/returns',
  ];

  return paths.map((path) => ({
    url: new URL(path, siteUrl).toString(),
    lastModified: updated,
    changeFrequency: path === '' ? 'weekly' : 'monthly',
    priority: path === '' ? 1 : path === '/shop' ? 0.9 : 0.5,
  }));
}
