'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import BrandWordmark from '@/components/BrandWordmark';

function readCart() {
  try {
    const current = localStorage.getItem('ll_cart');
    const legacy = current ? [] : JSON.parse(localStorage.getItem('looper-cart') || '[]');
    const rows = current ? JSON.parse(current) : legacy;
    return rows.map((item) => ({
      key: item.key || `${item.id || item.slug || item.name}_${item.size || 'Free Size'}`,
      id: item.id,
      name: item.name,
      price: Number(item.price ?? item.sale_price ?? item.mrp ?? 0),
      size: item.size || 'Free Size',
      qty: Math.max(1, Number(item.qty ?? item.quantity ?? 1)),
      image_url: item.image_url || null
    }));
  } catch {
    return [];
  }
}

export default function Cart() {
  const [items, setItems] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setItems(readCart());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) {
      localStorage.setItem('ll_cart', JSON.stringify(items));
      localStorage.removeItem('looper-cart');
    }
  }, [items, loaded]);

  const updateQuantity = (index, qty) => {
    setItems((current) => current.map((item, i) => i === index
      ? { ...item, qty: Math.max(1, Math.min(20, Number(qty) || 1)) }
      : item));
  };
  const removeItem = (index) => setItems((current) => current.filter((_, i) => i !== index));
  const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);

  if (!loaded) return <main className="kids-store"><p>Loading your bag...</p></main>;

  return (
    <main className="kids-store">
      <div className="kids-announcement">LITTLE STYLE. BIG SMILE.</div>
      <header className="kids-header">
        <Link href="/" className="kids-logo"><BrandWordmark /></Link>
        <nav className="kids-nav"><Link href="/">Home</Link><Link href="/shop">Shop</Link><Link href="/cart">Cart</Link></nav>
      </header>
      <section className="section">
        <div style={{ textAlign: 'center', marginBottom: 30 }}>
          <h1 style={{ color: '#48a8ef', fontSize: 40 }}>My Shopping Bag</h1>
          <p className="muted">Review your items before checkout.</p>
        </div>
        {!items.length ? (
          <div style={{ textAlign: 'center', padding: 55, background: '#eaf7ff', borderRadius: 25 }}>
            <h2>Your bag is empty!</h2><p>Find something lovely for your little one.</p>
            <Link href="/shop" className="kids-button">Explore Shop</Link>
          </div>
        ) : (
          <div className="ll-cart-layout">
            <div>
              {items.map((item, index) => (
                <article key={item.key} className="ll-cart-item">
                  {item.image_url ? <img src={item.image_url} alt={item.name} /> : <div className="ll-cart-placeholder">LOOPER LEAP</div>}
                  <div className="ll-cart-item-info">
                    <h3>{item.name}</h3><p className="muted">Size: {item.size}</p>
                    <strong>₹{item.price.toLocaleString('en-IN')}</strong>
                    <div className="ll-cart-qty">
                      <button type="button" onClick={() => updateQuantity(index, item.qty - 1)} aria-label="Decrease quantity">−</button>
                      <span>{item.qty}</span>
                      <button type="button" onClick={() => updateQuantity(index, item.qty + 1)} aria-label="Increase quantity">+</button>
                    </div>
                  </div>
                  <button type="button" className="ll-cart-remove" onClick={() => removeItem(index)}>Remove</button>
                </article>
              ))}
            </div>
            <aside className="ll-cart-summary">
              <h2>Order Summary</h2>
              <p>Items: {items.reduce((sum, item) => sum + item.qty, 0)}</p>
              <div className="ll-cart-total"><span>Subtotal</span><strong>₹{total.toLocaleString('en-IN')}</strong></div>
              <p className="muted">Delivery charges, if any, are confirmed before dispatch.</p>
              <Link href="/checkout" className="kids-button">Proceed to Checkout</Link>
              <Link href="/shop" className="ll-continue-shopping">Continue Shopping</Link>
            </aside>
          </div>
        )}
      </section>
      <footer className="kids-footer"><div className="footer-logo"><BrandWordmark /></div><p>Little Style. Big Smile.</p><small>© 2026. All Rights Reserved.</small></footer>
    </main>
  );
}
