import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getProduct } from '@/lib/data';
import ProductGallery from '@/components/ProductGallery';
import ProductPurchase from '@/components/components/ProductPurchase';
import BrandWordmark from '@/components/BrandWordmark';

export const dynamic = 'force-dynamic';

export default async function ProductPage({ params }) {
  const { slug } = params;
  const product = await getProduct(slug);
  if (!product) notFound();

  const price = Number(product.sale_price || product.mrp || 0);
  const mrp = Number(product.mrp || price);
  const discount = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;

  return (
    <main className="kids-store">
      <div className="kids-announcement">LITTLE STYLE. BIG SMILE.</div>
      <header className="kids-header">
        <Link href="/" className="kids-logo"><BrandWordmark /></Link>
        <nav className="kids-nav">
          <Link href="/">Home</Link>
          <Link href="/shop">Shop</Link>
          <Link href="/cart">Cart 🛍️</Link>
        </nav>
      </header>

      <section className="section">
        <p className="muted">
          <Link href="/">Home</Link> / <Link href="/shop">Shop</Link> / {product.name}
        </p>
        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))',
          gap: 35, alignItems: 'start', marginTop: 25
        }}>
          <ProductGallery product={product} />
          <div>
            <span style={{ color: '#08a4cf', fontWeight: 800, letterSpacing: '.08em' }}>
              {product.category || 'Kids Collection'}
            </span>
            <h1 style={{ fontSize: 'clamp(28px,5vw,42px)', color: '#202522', margin: '15px 0' }}>
              {product.name}
            </h1>
            <p>{product.description || 'Cute style and everyday comfort for little adventures.'}</p>
            <div style={{ margin: '22px 0' }}>
              <strong style={{ fontSize: 30, color: '#202522' }}>₹{price.toLocaleString('en-IN')}</strong>
              {mrp > price && <span style={{ marginLeft: 12, textDecoration: 'line-through', color: '#888' }}>₹{mrp.toLocaleString('en-IN')}</span>}
              {discount > 0 && <span style={{ marginLeft: 10, color: '#087f9f', fontWeight: 800 }}>{discount}% OFF</span>}
            </div>
            <p style={{ color: product.stock_qty > 0 ? '#16834c' : '#b42318', fontWeight: 700 }}>
              {product.stock_qty > 0 ? `In Stock · ${product.stock_qty} available` : 'Currently Out of Stock'}
            </p>

            <ProductPurchase product={product} />

            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 22 }}>
              <Link href="/cart" className="kids-button">View Cart 🛍️</Link>
              <Link href={`/shop?category=${encodeURIComponent(product.category || 'All')}`} className="kids-button">
                Continue Shopping
              </Link>
            </div>
            <p style={{ color: '#68716b', fontSize: 12, marginTop: 12 }}>
              Select a size and quantity, then Add to Cart. Review your selected products in the shopping bag before checkout.
            </p>
          </div>
        </div>
      </section>

      <footer className="kids-footer">
        <div className="footer-logo"><BrandWordmark /></div>
        <p>Little Style. Big Smile.</p>
        <small>© {new Date().getFullYear()}. All Rights Reserved.</small>
      </footer>
    </main>
  );
}
