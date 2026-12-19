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

export default async function ProductPage({ params }) {
  const product = await getProduct(params.slug);
  if (!product) notFound();

  return (
    <main className="ll-storefront ll-product-page">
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
