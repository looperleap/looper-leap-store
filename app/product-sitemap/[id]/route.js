import { getSitemapProducts } from '@/lib/data';

export const dynamic = 'force-dynamic';
export const revalidate = 3600;

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.looperleap.com';
const SEGMENT_SIZE = 50000;

function xmlEscape(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&apos;',
  })[character]);
}

export async function GET(_request, { params }) {
  const segment = Number(String(params.id || '').replace(/\.xml$/i, ''));
  if (!Number.isInteger(segment) || segment < 1 || segment > 2) {
    return new Response('Not found', { status: 404 });
  }

  try {
    const products = await getSitemapProducts({
      start: (segment - 1) * SEGMENT_SIZE,
      limit: SEGMENT_SIZE,
    });
    const entries = products
      .filter((product) => typeof product.slug === 'string' && product.slug.length > 0)
      .map((product) => {
        const url = new URL('/product/' + encodeURIComponent(product.slug), siteUrl).toString();
        const lastmod = product.created_at && Number.isFinite(Date.parse(product.created_at))
          ? `<lastmod>${new Date(product.created_at).toISOString()}</lastmod>`
          : '';
        return `<url><loc>${xmlEscape(url)}</loc>${lastmod}</url>`;
      });

    const body = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join('')}</urlset>`;
    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
      },
    });
  } catch (error) {
    console.error('Product sitemap generation failed:', { message: error?.message || 'unknown error' });
    return new Response('Product sitemap temporarily unavailable', {
      status: 503,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
}
