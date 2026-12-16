'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

export default function Cart() {
  const [items, setItems] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      setItems(JSON.parse(localStorage.getItem('looper-cart') || '[]'));
    } catch {
      setItems([]);
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) {
      localStorage.setItem('looper-cart', JSON.stringify(items));
    }
  }, [items, loaded]);

  const updateQuantity = (index, change) => {
    setItems((current) =>
      current
        .map((item, i) =>
          i === index
            ? { ...item, quantity: Math.max(1, Number(item.quantity || 1) + change) }
            : item
        )
    );
  };

  const removeItem = (index) => {
    setItems((current) => current.filter((_, i) => i !== index));
  };

  const total = items.reduce(
    (sum, item) =>
      sum + Number(item.sale_price || item.mrp || 0) * Number(item.quantity || 1),
    0
  );

  if (!loaded) return <main className="kids-store"><p>Loading your bag...</p></main>;

  return (
    <main className="kids-store">
      <div className="kids-announcement">
        LITTLE STYLE. BIG SMILE.
      </div>

      <header className="kids-header">
        <Link href="/" className="kids-logo">
          <img src="/brand/looper-leap-neon-wordmark.webp" alt="LOOPER LEAP" className="brand-wordmark-image" />
        </Link>

        <nav className="kids-nav">
          <Link href="/">Home</Link>
          <Link href="/shop">Shop</Link>
          <Link href="/cart">Cart 🛍️</Link>
        </nav>
      </header>

      <section className="section">
        <div style={{ textAlign: 'center', marginBottom: 30 }}>
          <h1 style={{ color: '#48a8ef', fontSize: 40 }}>
            My Shopping Bag 🛍️
          </h1>
          <p className="muted">Your little one's favourites are waiting!</p>
        </div>

        {items.length === 0 ? (
          <div style={{
            textAlign: 'center',
            padding: 55,
            background: '#eaf7ff',
            borderRadius: 25
          }}>
            <div style={{ fontSize: 75 }}>🐰</div>
            <h2>Your bag is empty!</h2>
            <p>Let's find something cute for your little one.</p>
            <Link href="/shop" className="kids-button">
              Explore Shop 💛
            </Link>
          </div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) minmax(250px, 320px)',
            gap: 25,
            alignItems: 'start'
          }}>
            <div>
              {items.map((item, index) => (
                <div key={`${item.id || item.slug || item.name}-${index}`} style={{
                  display: 'flex',
                  gap: 18,
                  alignItems: 'center',
                  padding: 18,
                  marginBottom: 15,
                  background: '#fff',
                  borderRadius: 20,
                  boxShadow: '0 4px 18px #0000000a',
                  flexWrap: 'wrap'
                }}>
                  {item.image_url ? (
                    <img
                      src={item.image_url}
                      alt={item.name}
                      style={{
                        width: 100,
                        height: 110,
                        objectFit: 'contain',
                        background: '#eaf7ff',
                        borderRadius: 15
                      }}
                    />
                  ) : (
                    <div style={{
                      width: 100,
                      height: 110,
                      display: 'grid',
                      placeItems: 'center',
                      background: '#eaf7ff',
                      borderRadius: 15,
                      fontSize: 45
                    }}>
                      🐰
                    </div>
                  )}

                  <div style={{ flex: 1, minWidth: 130 }}>
                    <h3>{item.name}</h3>
                    <strong style={{ color: '#239b70', fontSize: 19 }}>
                      ₹{Number(item.sale_price || item.mrp || 0)}
                    </strong>

                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      marginTop: 12
                    }}>
                      <button type="button" onClick={() => updateQuantity(index, -1)}>−</button>
                      <strong>{item.quantity || 1}</strong>
                      <button type="button" onClick={() => updateQuantity(index, 1)}>+</button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeItem(index)}
                    style={{
                      border: 0,
                      background: '#fff0e9',
                      color: '#d9534f',
                      padding: '10px 14px',
                      borderRadius: 20,
                      cursor: 'pointer',
                      fontWeight: 800
                    }}
                  >
                    Remove ✕
                  </button>
                </div>
              ))}
            </div>

            <aside style={{
              padding: 25,
              background: '#fff5c9',
              borderRadius: 22
            }}>
              <h2>Order Summary</h2>
              <p>Items: {items.reduce((sum, item) => sum + Number(item.quantity || 1), 0)}</p>
              <hr />
              <h2 style={{ color: '#239b70' }}>
                Total: ₹{total.toLocaleString('en-IN')}
              </h2>
              <Link
                href="/checkout"
                className="kids-button"
                style={{
                  display: 'block',
                  textAlign: 'center',
                  marginTop: 20
                }}
              >
                Proceed to Checkout →
              </Link>
              <Link
                href="/shop"
                style={{
                  display: 'block',
                  textAlign: 'center',
                  marginTop: 15
                }}
              >
                Continue Shopping
              </Link>
            </aside>
          </div>
        )}
      </section>

      <footer className="kids-footer">
        <div className="footer-logo">
          <img src="/brand/looper-leap-neon-wordmark.webp" alt="LOOPER LEAP" className="brand-wordmark-image" />
        </div>
        <p>Little Style. Big Smile.</p>
        <small>© 2026. All Rights Reserved.</small>
      </footer>
    </main>
  );
}
