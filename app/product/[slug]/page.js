import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getProduct } from '@/lib/data';
import ProductGallery from '@/components/ProductGallery';
import ProductPurchase from '@/components/components/ProductPurchase';
import StoreHeader from '@/components/StoreHeader';
import BrandWordmark from '@/components/BrandWordmark';

export const dynamic = 'force-dynamic';

export default async function ProductPage({ params }) {
  const product = await getProduct(params.slug);
  if (!product) notFound();
  const price = Number(product.sale_price || product.mrp || 0);
  const mrp = Number(product.mrp || price);
  const discount = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;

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
          <div className="ll-product-detail-price"><strong>₹{price.toLocaleString('en-IN')}</strong>{mrp > price && <del>₹{mrp.toLocaleString('en-IN')}</del>}{discount > 0 && <span>{discount}% OFF</span>}</div>
          <p className={product.stock_qty > 0 ? 'll-stock-available' : 'll-stock-unavailable'}>{product.stock_qty > 0 ? (product.stock_by_size ? 'SIZE-WISE STOCK AVAILABLE' : 'IN STOCK · ' + product.stock_qty + ' AVAILABLE') : 'CURRENTLY OUT OF STOCK'}</p>
          <ProductPurchase product={product} />
          <div className="ll-product-secondary-actions"><Link href="/cart">VIEW SHOPPING BAG ↗</Link><Link href="/shop">CONTINUE SHOPPING</Link></div>
          <p className="ll-product-note">Choose your size and quantity before adding this item to your shopping bag.</p>
        </div>
      </section>
      <footer className="ll-store-footer"><Link href="/" className="ll-store-footer-logo"><BrandWordmark /></Link><p>THE LEADER OF ELITE.</p><div><Link href="/shop">SHOP</Link><Link href="/account">ACCOUNT</Link><Link href="/cart">SHOPPING BAG</Link></div><small>© {new Date().getFullYear()} LOOPER LEAP. ALL RIGHTS RESERVED.</small></footer>
    </main>
  );
}
