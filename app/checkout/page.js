
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import BrandWordmark from '@/components/BrandWordmark';
import StoreHeader from '@/components/StoreHeader';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

export default function Checkout() {
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
    city: '',
    state: '',
    pincode: ''
  });

  const [items, setItems] = useState([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [accessToken, setAccessToken] = useState('');
  const [country, setCountry] = useState('IN');

  useEffect(() => {
    const countryMatch = document.cookie.match(/(?:^|; )ll-country=([^;]+)/);
    if (countryMatch && ['IN', 'AE', 'SA'].includes(decodeURIComponent(countryMatch[1]))) setCountry(decodeURIComponent(countryMatch[1]));
    const syncCountry = () => {
      const current = document.cookie.match(/(?:^|; )ll-country=([^;]+)/);
      setCountry(current && ['IN', 'AE', 'SA'].includes(decodeURIComponent(current[1])) ? decodeURIComponent(current[1]) : 'IN');
    };
    window.addEventListener('ll-country-change', syncCountry);
    let active = true;
    try {
      const supabase = getSupabaseBrowserClient();
      supabase.auth.getSession().then(({ data }) => {
        if (!active) return;
        const session = data.session;
        if (!session) { window.location.replace('/account?next=/checkout'); return; }
        setAccessToken(session.access_token);
        const metadata = session.user.user_metadata || {};
        setForm(current => ({ ...current, name: metadata.full_name || '', phone: metadata.phone || '', email: session.user.email || '', address: metadata.delivery_address || '', city: metadata.delivery_city || '', state: metadata.delivery_state || '', pincode: metadata.delivery_pincode || '' }));
      });
    } catch (error) { setMessage(error.message); }
    try {
      setItems(JSON.parse(localStorage.getItem('looper-cart') || '[]'));
    } catch {
      setItems([]);
    }
    return () => { active = false; window.removeEventListener('ll-country-change', syncCountry); };
  }, []);

  const total = items.reduce(
    (sum, p) =>
      sum + Number(p.sale_price || p.mrp || 0) * Number(p.quantity || 1),
    0
  );

  function update(e) {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  }

  async function placeOrder(e) {
    e.preventDefault();
    setMessage('');
    if (country !== 'IN') {
      setMessage('International checkout is not available yet. Please switch to India or contact LOOPER LEAP.');
      return;
    }

    if (!items.length) {
      setMessage('Your shopping bag is empty.');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + accessToken
        },
        body: JSON.stringify({
          customer_name: form.name,
          phone: form.phone,
          email: form.email,
          address: form.address,
          city: form.city,
          state: form.state,
          pincode: form.pincode,
          items,
          total_amount: total,
          payment_method: 'COD'
        })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Order failed.');
      }

      localStorage.removeItem('looper-cart');
      setItems([]);
      setSuccess(true);

      setMessage(
        `Your order has been placed successfully! Order ID: ${result.order?.id || 'Confirmed'}`
      );

    } catch (error) {
      setMessage(error.message || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="ll-storefront ll-checkout-page">

      <StoreHeader />

      <section className="section">

        <div style={{ textAlign: 'center', marginBottom: 30 }}>
          <h1 style={{ color: '#48a8ef', fontSize: 40 }}>
            Checkout 💛
          </h1>
          <p className="muted">
            Just a few details and your little one's favourites are on their way!
          </p>
        </div>

        {success ? (
          <div style={{
            maxWidth: 650,
            margin: 'auto',
            padding: 40,
            textAlign: 'center',
            background: '#eafff2',
            borderRadius: 25
          }}>
            <div style={{ fontSize: 75 }}>🎉🐰</div>
            <h2>Order Placed Successfully!</h2>
            <p>{message}</p>
            <Link href="/shop" className="kids-button">
              Continue Shopping
            </Link>
          </div>
        ) : items.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <h2>Your shopping bag is empty! 🛍️</h2>
            <Link href="/shop" className="kids-button">
              Explore Shop
            </Link>
          </div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) minmax(250px, 320px)',
            gap: 25,
            alignItems: 'start'
          }}>

            <form
              onSubmit={placeOrder}
              style={{
                background: '#fff',
                padding: 25,
                borderRadius: 22,
                boxShadow: '0 4px 20px #0000000a'
              }}
            >
              <h2>🚚 Delivery Details</h2>
              <p style={{ color: '#718096' }}>Signed in as {form.email}</p>

              <input
                type="text"
                name="name"
                placeholder="Full Name"
                value={form.name}
                readOnly
                required
                style={inputStyle}
              />

              <input
                type="tel"
                name="phone"
                placeholder="10 Digit Mobile Number"
                value={form.phone}
                readOnly
                required
                pattern="[0-9]{10}"
                maxLength={10}
                style={inputStyle}
              />

              <input
                type="email"
                name="email"
                placeholder="Email Address"
                value={form.email}
                readOnly
                style={inputStyle}
              />

              <textarea
                name="address"
                placeholder="Full Delivery Address"
                value={form.address}
                onChange={update}
                required
                rows={4}
                style={inputStyle}
              />

              <input
                type="text"
                name="city"
                placeholder="City"
                value={form.city}
                onChange={update}
                required
                style={inputStyle}
              />

              <input
                type="text"
                name="state"
                placeholder="State"
                value={form.state}
                onChange={update}
                required
                style={inputStyle}
              />

              <input
                type="text"
                name="pincode"
                placeholder="6 Digit PIN Code"
                value={form.pincode}
                onChange={update}
                required
                pattern="[0-9]{6}"
                maxLength={6}
                style={inputStyle}
              />

              <h3>💵 Payment Method</h3>
              {country !== 'IN' && <p role="status" style={{ color: '#8a5a00', fontWeight: 700 }}>International checkout is not available yet. Please switch the country to India to continue.</p>}

              <div style={{
                padding: 15,
                background: '#fff5c9',
                borderRadius: 15,
                marginBottom: 20,
                fontWeight: 800
              }}>
                ✓ Cash on Delivery (COD)
              </div>

              <button
                type="submit"
                className="kids-button"
                disabled={loading || country !== 'IN'}
                style={{
                  width: '100%',
                  border: 0,
                  cursor: loading ? 'not-allowed' : 'pointer',
                  opacity: loading ? 0.6 : 1
                }}
              >
                {loading ? 'Placing Your Order...' : 'Place My Order 🎁'}
              </button>

              {message && (
                <p style={{ color: '#d9534f', marginTop: 15 }}>
                  {message}
                </p>
              )}
            </form>

            <aside style={{
              padding: 25,
              background: '#eaf7ff',
              borderRadius: 22
            }}>
              <h2>Order Summary 🛍️</h2>

              {items.map((item, index) => (
                <div key={`${item.id || item.slug || item.name}-${index}`} style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 10,
                  margin: '15px 0'
                }}>
                  <span>
                    {item.name} × {item.quantity || 1}
                  </span>
                  <strong>
                    ₹{(
                      Number(item.sale_price || item.mrp || 0) *
                      Number(item.quantity || 1)
                    ).toLocaleString('en-IN')}
                  </strong>
                </div>
              ))}

              <hr />

              <h2 style={{ color: '#239b70' }}>
                Total: ₹{total.toLocaleString('en-IN')}
              </h2>

              <Link
                href="/cart"
                style={{ display: 'block', marginTop: 15 }}
              >
                ← Back to Shopping Bag
              </Link>
            </aside>

          </div>
        )}

      </section>

      <footer className="kids-footer">
        <div className="footer-logo">
          <BrandWordmark />
        </div>
        <p>Little Style. Big Smile.</p>
        <small>© 2026. All Rights Reserved.</small>
      </footer>

    </main>
  );
}

const inputStyle = {
  display: 'block',
  width: '100%',
  padding: 14,
  marginBottom: 15,
  border: '2px solid #dff3ff',
  borderRadius: 12,
  fontSize: 15,
  boxSizing: 'border-box'
};
