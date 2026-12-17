'use client';

import { useState } from 'react';
import Link from 'next/link';

export default function TrackOrder() {
const [orderId, setOrderId] = useState('');
const [phone, setPhone] = useState('');
const [order, setOrder] = useState(null);
const [loading, setLoading] = useState(false);
const [message, setMessage] = useState('');

async function trackOrder(e) {
e.preventDefault();
setLoading(true);
setOrder(null);
setMessage('');

try {
  const response = await fetch('/api/track-order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      order_id: orderId.trim(),
      phone: phone.trim()
    })
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || 'Order not found.');
  }

  setOrder(result.order);
} catch (error) {
  setMessage('❌ ' + error.message);
} finally {
  setLoading(false);
}

}

return (
<main className="ll-storefront ll-track-order-page">
<div className="kids-announcement">
LOOPER LEAP — The Leader Of Elite.
</div>

  <header className="kids-header">
    <Link href="/" className="kids-logo">
      <span className="logo-blue">LOOPER</span>{' '}
      <span className="logo-yellow">LEAP</span>
    </Link>
    <nav className="kids-nav">
      <Link href="/">Home</Link>
      <Link href="/shop">Shop</Link>
    </nav>
  </header>

  <section className="section">
    <div style={{
      maxWidth: 550,
      margin: '30px auto',
      padding: 28,
      background: '#fff',
      borderRadius: 25,
      boxShadow: '0 5px 25px #0000000a'
    }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 65 }}>📦🐰</div>
        <h1 style={{ color: '#48a8ef' }}>Track Your Order</h1>
        <p className="muted">
          Enter your Order ID and phone number to check your delivery status.
        </p>
      </div>

      <form onSubmit={trackOrder}>
        <label>Order ID</label>
        <input
          value={orderId}
          onChange={(e) => setOrderId(e.target.value)}
          placeholder="Enter your order ID"
          required
          style={inputStyle}
        />

        <label>Phone Number</label>
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
          placeholder="10-digit Indian mobile number"
          required
          pattern="[6-9][0-9]{9}"
          maxLength={10}
          style={inputStyle}
        />

        <button
          type="submit"
          className="kids-button"
          disabled={loading}
          style={{ width: '100%', marginTop: 20 }}
        >
          {loading ? 'Checking...' : 'Track My Order →'}
        </button>
      </form>

      {message && (
        <p style={{ color: '#d33', textAlign: 'center' }}>
          {message}
        </p>
      )}

      {order && (
        <div style={{
          marginTop: 25,
          padding: 20,
          background: '#eaf7ff',
          borderRadius: 18
        }}>
          <h2 style={{ color: '#48a8ef' }}>Order Found! 🎉</h2>
          <p><strong>Order ID:</strong> {order.id}</p>
          <p><strong>Order Status:</strong> {order.status}</p>
          {order.tracking_number && (
            <p><strong>Tracking Number:</strong> {order.tracking_number}</p>
          )}
          <p><strong>Order Date:</strong> {new Date(order.created_at).toLocaleDateString('en-IN')}</p>
        </div>
      )}

      <p style={{ textAlign: 'center', marginTop: 25 }}>
        <Link href="/">← Back to Home</Link>
      </p>
    </div>
  </section>

  <footer className="kids-footer">
    <div className="footer-logo">
      🐰 <span>LOOPER</span> <strong>LEAP</strong>
    </div>
    <p>The Leader Of Elite.</p>
  </footer>
</main>

);
}

const inputStyle = {
width: '100%',
padding: 14,
border: '2px solid #dff3ff',
borderRadius: 12,
marginTop: 8,
marginBottom: 18,
boxSizing: 'border-box',
fontSize: 15
};
