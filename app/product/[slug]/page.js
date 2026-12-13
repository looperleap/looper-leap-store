
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getProduct } from '@/lib/data';

export const dynamic = 'force-dynamic';

export default async function ProductPage({ params }) {
  const { slug } = params;
  const product = await getProduct(slug);

  if (!product) {
    notFound();
  }

  const price = Number(product.sale_price || product.mrp || 0);
  const mrp = Number(product.mrp || price);
  const discount = mrp > price
    ? Math.round(((mrp - price) / mrp) * 100)
    : 0;

  return (
    <main className="kids-store">
      <div className="kids-announcement">
        🌈 LOOPER LEAP — Little Style. Big Smile! 🐰
      </div>

      <header className="kids-header">
        <Link href="/" className="kids-logo">
          🐰 <span className="logo-blue">LOOPER</span>{' '}
          <span className="logo-yellow">LEAP</span>
        </Link>

        <nav className="kids-nav">
          <Link href="/">Home</Link>
          <Link href="/shop">Shop</Link>
          <Link href="/cart">Cart 🛍️</Link>
        </nav>
      </header>

      <section className="section">
        <p className="muted">
          <Link href="/">Home</Link> /{' '}
          <Link href="/shop">Shop</Link> / {product.name}
        </p>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))',
          gap: 35,
          alignItems: 'center',
          marginTop: 25
        }}>
          <div style={{
            background: '#eaf7ff',
            borderRadius: 28,
            minHeight: 350,
            display: 'grid',
            placeItems: 'center',
            overflow: 'hidden'
          }}>
            {product.image_url ? (
              <img
                src={product.image_url}
                alt={product.name}
                style={{
                  width: '100%',
                  height: 400,
                  objectFit: 'contain'
                }}
              />
            ) : (
              <span style={{ fontSize: 120 }}>🐰</span>
            )}
          </div>

          <div>
            <span style={{ color: '#e99b36', fontWeight: 900 }}>
              🌈 {product.category || 'Kids Collection'}
            </span>

            <h1 style={{
              fontSize: 'clamp(30px,5vw,46px)',
              color: '#48a8ef',
              margin: '15px 0'
            }}>
              {product.name}
            </h1>

            <p>{product.description || 'Cute style and everyday comfort for little adventures.'}</p>

            <div style={{ margin: '25px 0' }}>
              <strong style={{ fontSize: 30, color: '#239b70' }}>
                ₹{price}
              </strong>

              {mrp > price && (
                <span style={{
                  marginLeft: 12,
                  textDecoration: 'line-through',
                  color: '#888'
                }}>
                  ₹{mrp}
                </span>
              )}

              {discount > 0 && (
                <span style={{
                  marginLeft: 10,
                  color: '#e58a27',
                  fontWeight: 800
                }}>
                  {discount}% OFF
                </span>
              )}
            </div>

            {product.sizes?.length > 0 && (
              <div style={{ marginBottom: 22 }}>
                <h3>Available Sizes</h3>
                <div style={{
                  display: 'flex',
                  gap: 10,
                  flexWrap: 'wrap',
                  marginTop: 10
                }}>
                  {product.sizes.map((size) => (
                    <span key={size} style={{
                      padding: '10px 16px',
                      background: '#eaf7ff',
                      borderRadius: 20,
                      fontWeight: 800
                    }}>
                      {size}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <p style={{
              color: product.stock_qty > 0 ? '#239b70' : '#d9534f',
              fontWeight: 800
            }}>
              {product.stock_qty > 0
                ? `In Stock (${product.stock_qty} available)`
                : 'Currently Out of Stock'}
            </p>

            <div style={{
              display: 'flex',
              gap: 12,
              flexWrap: 'wrap',
              marginTop: 25
            }}>
              <Link href="/cart" className="kids-button">
                View Cart 🛍️
              </Link>

              <Link href="/shop" className="kids-button">
                Continue Shopping
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="kids-footer">
        <div className="footer-logo">
          🐰 <span>LOOPER</span> <strong>LEAP</strong>
        </div>
        <p>Little Style. Big Smile.</p>
        <small>© 2026 LOOPER LEAP. All Rights Reserved.</small>
      </footer>
    </main>
  );
}
