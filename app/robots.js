const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://looperleap.com').replace(/\/$/, '');
export default function robots() {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/api', '/account', '/checkout', '/cart'] }],
    sitemap: siteUrl + '/sitemap.xml',
    host: siteUrl
  };
}
