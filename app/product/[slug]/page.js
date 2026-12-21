import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getProduct } from '@/lib/data';
import ProductGallery from '@/components/ProductGallery';
import ProductPurchase from '@/components/components/ProductPurchase';
import StoreHeader from '@/components/StoreHeader';
import BrandWordmark from '@/components/BrandWordmark';
import IndiaPrice from '@/components/IndiaPrice';
import WishlistButton from '@/components/WishlistButton';

export const dynamic = 'force-dynamic';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://looperleap.com';

function productPath(slug) {
  return '/product/' + encodeURIComponent(slug);
}

export async function generateMetadata({ params }) {
  const product = await getProduct(params.slug);
  if (!product) {
    return {
      title: 'Product unavailable',
      robots: { index: false, follow: false },
    };
  }

  const description = (product.description || `Shop ${product.name} from LOOPER LEAP. Thoughtfully made everyday clothing, available in India.`).trim().slice(0, 160);
  const url = productPath(product.slug);
  const images = Array.isArray(product.image_urls) && product.image_urls.length
    ? product.image_urls
    : product.image_url ? [product.image_url] : [];

  return {
    title: product.name,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'website',
      locale: 'en_IN',
      url,
      title: product.name + ' | LOOPER LEAP',
      description,
      images,
    },
    twitter: {
      card: images.length ? 'summary_large_image' : 'summary',
      title: product.name + ' | LOOPER LEAP',
      description,
      images,
    },
  };
}

function buildProductStructuredData(product) {
  const url = new URL(productPath(product.slug), siteUrl).toString();
  const images = Array.isArray(product.image_urls) && product.image_urls.length
    ? product.image_urls
    : product.image_url ? [product.image_url] : [];
  const priceValue = Number(product.is_on_sale && product.sale_price != null ? product.sale_price : product.mrp ?? product.sale_price);
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description || product.name + ' by LOOPER LEAP',
    brand: { '@type': 'Brand', name: 'LOOPER LEAP' },
    category: product.category,
    ...(images.length ? { image: images } : {}),
    ...(Array.isArray(product.sizes) && product.sizes.length ? { size: product.sizes } : {}),
  };

  if (Number.isFinite(priceValue) && priceValue > 0) {
    schema.offers = {
      '@type': 'Offer',
      url,
      priceCurrency: 'INR',
      price: priceValue.toFixed(2),
      itemCondition: 'https://schema.org/NewCondition',
      ...(product.in_stock === null ? {} : {
        availability: product.in_stock
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      }),
    };
  }
  return schema;
}

function jsonLd(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

export default async function ProductPage({ params }) {
  const product = await getProduct(params.slug);
  if (!product) notFound();

  const productUrl = new URL(productPath(product.slug), siteUrl).toString();
  const productSchema = buildProductStructuredData(product);
  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: new URL('/', siteUrl).toString() },
      { '@type': 'ListItem', position: 2, name: 'Shop', item: new URL('/shop', siteUrl).toString() },
      { '@type': 'ListItem', position: 3, name: product.name, item: productUrl },
    ],
  };

  return (
    <main className="ll-storefront ll-product-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(productSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbSchema) }} />
      <StoreHeader />
      <div className="ll-product-breadcrumb"><Link href="/">HOME</Link><span>/</span><Link href="/shop">SHOP</Link><span>/</span><span>{product.name}</span></div>
      <section className="ll-product-detail">
        <div className="ll-product-gallery-wrap"><ProductGallery product={product} /></div>
        <div className="ll-product-information">
          <p className="ll-eyebrow">{product.category || 'LOOPER LEAP COLLECTION'}</p>
          <h1>{product.name}</h1>
          <p className="ll-product-description">{product.description || 'Everyday comfort, thoughtfully made.'}</p>
          {product.fabric_details && <section className="ll-product-spec"><h2>Fabric & feel</h2><p>{product.fabric_details}</p></section>}
          {product.care_instructions && <section className="ll-product-spec"><h2>Care instructions</h2><p>{product.care_instructions}</p></section>}
          {Array.isArray(product.sizes) && product.sizes.length > 0 && <section className="ll-product-spec"><h2>Available sizes</h2><p>{product.sizes.join(' · ')}</p></section>}
          <div className="ll-product-detail-price"><strong><IndiaPrice product={product} /></strong></div>
          <WishlistButton product={product} />
          {product.in_stock === false && <p className="ll-stock-unavailable">CURRENTLY UNAVAILABLE</p>}
          <ProductPurchase product={product} />
          <div className="ll-product-secondary-actions"><Link href="/cart">VIEW SHOPPING BAG ↗</Link><Link href="/shop">CONTINUE SHOPPING</Link></div>
          <p className="ll-product-note">Choose your size and quantity before adding this item to your shopping bag.</p>
        </div>
      </section>
      <footer className="ll-store-footer"><Link href="/" className="ll-store-footer-logo"><BrandWordmark /></Link><p>THE LEADER OF ELITE.</p><div><Link href="/shop">SHOP</Link><Link href="/account">ACCOUNT</Link><Link href="/cart">SHOPPING BAG</Link></div><small>© {new Date().getFullYear()} LOOPER LEAP. ALL RIGHTS RESERVED.</small></footer>
    </main>
  );
}
