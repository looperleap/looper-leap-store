'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import BrandWordmark from '@/components/BrandWordmark';

function readCart() {
  try {
    const current = localStorage.getItem('ll_cart');
    const rows = current ? JSON.parse(current) : JSON.parse(localStorage.getItem('looper-cart') || '[]');
    return rows.map((item) => ({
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

export default function Checkout() {
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', city: '', state: '', pincode: '' });
  const [items, setItems] = useState([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    setItems(readCart());
  }, []);

  const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function placeOrder(event) {
    event.preventDefault();
    setMessage('');
    if (!items.length) { setMessage('Your shopping bag is empty.'); return; }
    setLoading(true);
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: form.name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
          address: form.address.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
          pincode: form.pincode.trim(),
          items: items.map(({ id, size, qty }) => ({ product_id: id, size, quantity: qty })),
          payment_method: 'COD'
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Order failed.');
      localStorage.removeItem('ll_cart');
      localStorage.removeItem('looper-cart');
      setItems([]);
      setSuccess(true);
      setMessage(`Your order has been placed. Order ID: ${result.order?.id || 'Confirmed'}`);
    } catch (error) {
      setMessage(error.message || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="kids-store">
      <div className="kids-announcement">LITTLE STYLE. BIG SMILE.</div>
      <header className="kids-header">
        <Link href="/" className="kids-logo"><BrandWordmark /></Link>
        <nav className="kids-nav"><Link href="/">Home</Link><Link href="/shop">Shop</Link><Link href="/cart">Cart</Link></nav>
      </header>
      <section className="section">
        <div style={{ textAlign: 'center', marginBottom: 30 }}>
          <h1 style={{ color: '#48a8ef', fontSize: 40 }}>Checkout</h1>
          <p className="muted">Securely review your order and delivery details.</p>
        </div>
        {success ? (
          <div className="ll-checkout-success"><div style={{ fontSize: 58 }}>✓</div><h2>Order received!</h2><p>{message}</p><p className="muted">Payment method: Cash on Delivery. Our team will confirm your order.</p><Link href="/shop" className="kids-button">Continue Shopping</Link></div>
        ) : !items.length ? (
          <div style={{ textAlign: 'center', padding: 40 }}><h2>Your shopping bag is empty.</h2><Link href="/shop" className="kids-button">Explore Shop</Link></div>
        ) : (
          <div className="ll-checkout-layout">
            <form onSubmit={placeOrder} className="ll-checkout-form">
              <h2>Delivery details</h2>
              <label>Full name<input name="name" autoComplete="name" value={form.name} onChange={update} required maxLength={100} /></label>
              <label>Mobile number<input name="phone" type="tel" autoComplete="tel" inputMode="numeric" pattern="[0-9]{10}" maxLength={10} value={form.phone} onChange={update} required /></label>
              <label>Email address (optional)<input name="email" type="email" autoComplete="email" value={form.email} onChange={update} /></label>
              <label>Delivery address<textarea name="address" autoComplete="street-address" rows={3} value={form.address} onChange={update} required maxLength={500} /></label>
              <div className="ll-checkout-grid">
                <label>City<input name="city" autoComplete="address-level2" value={form.city} onChange={update} required /></label>
                <label>State<input name="state" autoComplete="address-level1" value={form.state} onChange={update} required /></label>
                <label>PIN code<input name="pincode" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="postal-code" value={form.pincode} onChange={update} required /></label>
              </div>
              <h3>Payment method</h3>
              <div className="ll-cod-note"><strong>Cash on Delivery (COD)</strong><span>Pay the courier when your order is delivered. COD availability depends on delivery service coverage.</span></div>
              <button className="kids-button ll-place-order" type="submit" disabled={loading}>{loading ? 'Placing order…' : 'Place order'}</button>
              {message && <p role="alert" className="ll-form-message">{message}</p>}
            </form>
            <aside className="ll-checkout-summary">
              <h2>Order summary</h2>
              {items.map((item, index) => <div className="ll-checkout-line" key={`${item.id}-${item.size}-${index}`}><span>{item.name}<small>Size {item.size} · Qty {item.qty}</small></span><strong>₹{(item.price * item.qty).toLocaleString('en-IN')}</strong></div>)}
              <div className="ll-cart-total"><span>Estimated total</span><strong>₹{total.toLocaleString('en-IN')}</strong></div>
              <p className="muted">Final price is verified against the live catalogue when the order is submitted.</p>
              <Link href="/cart" className="ll-continue-shopping">← Back to bag</Link>
            </aside>
          </div>
        )}
      </section>
      <footer className="kids-footer"><div className="footer-logo"><BrandWordmark /></div><p>Little Style. Big Smile.</p><small>© 2026. All Rights Reserved.</small></footer>
    </main>
  );
}
