
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import BrandWordmark from '@/components/BrandWordmark';
import StoreHeader from '@/components/StoreHeader';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

export default function Checkout() {
  const onlinePaymentsEnabled = process.env.NEXT_PUBLIC_RAZORPAY_CHECKOUT_ENABLED === 'true';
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
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [razorpayReady, setRazorpayReady] = useState(false);
  const [marketQuote, setMarketQuote] = useState(null);
  const [quoteError, setQuoteError] = useState('');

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

  useEffect(() => {
    if (!onlinePaymentsEnabled) { setRazorpayReady(false); return; }
    if (document.querySelector('script[data-razorpay-checkout]')) {
      setRazorpayReady(Boolean(window.Razorpay));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.dataset.razorpayCheckout = 'true';
    script.onload = () => setRazorpayReady(true);
    script.onerror = () => setMessage('Online payment could not be loaded. Please choose Cash on Delivery.');
    document.body.appendChild(script);
  }, [onlinePaymentsEnabled]);

  useEffect(() => {
    let active = true;
    if (!items.length) {
      setMarketQuote(null);
      setQuoteError('');
      return () => { active = false; };
    }
    const quoteItems = items.map(item => ({
      id: item.id,
      size: item.size,
      quantity: Number(item.quantity || 1)
    }));
    if (quoteItems.some(item => !item.id || !item.size)) {
      setMarketQuote(null);
      setQuoteError('Please refresh your shopping bag to update its market price.');
      return () => { active = false; };
    }
    setQuoteError('');
    fetch('/api/market/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: quoteItems }),
      cache: 'no-store'
    })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Market price is unavailable.');
        if (active) setMarketQuote(result);
      })
      .catch(error => {
        if (active) {
          setMarketQuote(null);
          setQuoteError(error.message || 'Market price is unavailable.');
        }
      });
    return () => { active = false; };
  }, [items, country]);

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
      setMessage('International checkout is not available yet. Please switch to India.');
      return;
    }
    if (!items.length) {
      setMessage('Your shopping bag is empty.');
      return;
    }
    if (!accessToken) {
      setMessage('Please sign in again before checkout.');
      return;
    }

    setLoading(true);
    try {
      if (paymentMethod === 'COD') {
        const response = await fetch('/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + accessToken },
          body: JSON.stringify({
            customer_name: form.name, phone: form.phone, email: form.email,
            address: form.address, city: form.city, state: form.state, pincode: form.pincode,
            items, payment_method: 'COD'
          })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Order failed.');
        localStorage.removeItem('looper-cart');
        setItems([]);
        setSuccess(true);
        setMessage('Your order has been placed successfully! Order ID: ' + (result.order?.id || 'Confirmed'));
        return;
      }

      if (!razorpayReady || typeof window.Razorpay !== 'function') {
        throw new Error('Online payment is not ready. Please choose Cash on Delivery.');
      }
      const createResponse = await fetch('/api/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + accessToken },
        body: JSON.stringify({ items: items.map(item => ({ id: item.id, size: item.size, quantity: item.quantity || 1 })) })
      });
      const gateway = await createResponse.json();
      if (!createResponse.ok) throw new Error(gateway.error || 'Could not start online payment.');

      const options = {
        key: gateway.key_id,
        amount: gateway.amount,
        currency: gateway.currency,
        name: 'LOOPER LEAP',
        description: 'Secure order payment',
        order_id: gateway.gateway_order_id,
        prefill: { name: form.name || gateway.customer?.name, email: form.email || gateway.customer?.email, contact: form.phone || gateway.customer?.contact },
        theme: { color: '#08b8e8' },
        handler: async (payment) => {
          try {
            const verifyResponse = await fetch('/api/payments/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + accessToken },
              body: JSON.stringify({
                ...payment, customer_name: form.name, phone: form.phone,
                address: form.address, city: form.city, state: form.state, pincode: form.pincode,
                items: items.map(item => ({ id: item.id, size: item.size, quantity: item.quantity || 1 }))
              })
            });
            const verified = await verifyResponse.json();
            if (!verifyResponse.ok) throw new Error(verified.error || 'Payment verification failed.');
            localStorage.removeItem('looper-cart');
            setItems([]);
            setSuccess(true);
            setMessage('Payment successful. Your order ID: ' + (verified.order?.id || 'Confirmed'));
          } catch (error) {
            setMessage(error.message || 'Payment was received but order confirmation needs support.');
          } finally {
            setLoading(false);
          }
        },
        modal: { ondismiss: () => setLoading(false) }
      };
      const checkout = new window.Razorpay(options);
      checkout.on('payment.failed', (event) => {
        setMessage(event.error?.description || 'Payment failed. You can retry or choose Cash on Delivery.');
        setLoading(false);
      });
      checkout.open();
    } catch (error) {
      setMessage(error.message || 'Something went wrong.');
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

              {country !== 'IN' && <p role="status" style={{ color: '#8a5a00', fontWeight: 700 }}>{marketQuote?.checkoutNotice || 'International checkout is not available yet. Please switch the country to India to continue.'}</p>}
              {quoteError && <p role="alert" style={{ color: '#b42318' }}>{quoteError}</p>}
              <h3>💵 Payment Method</h3>

              <div style={{ display: 'grid', gap: 10, marginBottom: 20 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 14, border: paymentMethod === 'COD' ? '2px solid #08b8e8' : '1px solid #e3e8ed', borderRadius: 12, cursor: 'pointer' }}>
                  <input type="radio" name="paymentMethod" value="COD" checked={paymentMethod === 'COD'} onChange={() => setPaymentMethod('COD')} />
                  <span><b>Cash on Delivery</b><small style={{ display: 'block', color: '#718096' }}>Pay when your order arrives</small></span>
                </label>
                {onlinePaymentsEnabled && <label style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 14, border: paymentMethod === 'ONLINE' ? '2px solid #08b8e8' : '1px solid #e3e8ed', borderRadius: 12, cursor: razorpayReady ? 'pointer' : 'not-allowed', opacity: razorpayReady ? 1 : 0.65 }}>
                  <input type="radio" name="paymentMethod" value="ONLINE" checked={paymentMethod === 'ONLINE'} disabled={!razorpayReady} onChange={() => setPaymentMethod('ONLINE')} />
                  <span><b>Pay Online</b><small style={{ display: 'block', color: '#718096' }}>{razorpayReady ? 'Secure payment powered by Razorpay' : 'Online payment is not enabled yet'}</small></span>
                </label>}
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
                {loading ? 'Please wait…' : paymentMethod === 'ONLINE' ? 'Pay Securely 🎁' : 'Place My Order 🎁'}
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

              {items.map((item, index) => {
                const quoteLine = marketQuote?.lines?.[index];
                const lineTotal = quoteLine?.lineTotal ?? (Number(item.sale_price || item.mrp || 0) * Number(item.quantity || 1));
                const currency = marketQuote?.currency || 'INR';
                const locale = marketQuote?.locale || 'en-IN';
                return (
                  <div key={`${item.id || item.slug || item.name}-${index}`} style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 10,
                    margin: '15px 0'
                  }}>
                    <span>{item.name} × {item.quantity || 1}</span>
                    <strong>{new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 2 }).format(lineTotal)}</strong>
                  </div>
                );
              })}

              <hr />

              <h2 style={{ color: '#239b70' }}>
                {country === 'IN' ? 'Subtotal' : 'Catalogue subtotal'}: {new Intl.NumberFormat(marketQuote?.locale || 'en-IN', { style: 'currency', currency: marketQuote?.currency || 'INR', maximumFractionDigits: 2 }).format(marketQuote?.subtotal ?? total)}
              </h2>
              {country !== 'IN' && <small style={{ color: '#718096' }}>{marketQuote?.disclaimer || 'Shipping, taxes and import duties are not included. International ordering is not open yet.'}</small>}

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
