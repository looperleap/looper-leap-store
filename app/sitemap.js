const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://looperleap.com').replace(/\/$/, '');
export default function sitemap() {
  const paths = ['/', '/shop', '/contact'];
  return paths.map(path => ({ url: siteUrl + path, lastModified: new Date(), changeFrequency: path === '/' ? 'daily' : 'weekly', priority: path === '/' ? 1 : 0.7 }));
}
