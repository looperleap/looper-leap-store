
'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import BrandWordmark from '@/components/BrandWordmark';
import StoreHeader from '@/components/StoreHeader';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { isValidIndianMobile, isValidIndianPincode } from '@/lib/india-only.mjs';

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
  const [couponCode, setCouponCode] = useState('');
  const [couponQuote, setCouponQuote] = useState(null);
  const [couponMessage, setCouponMessage] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  // Launch policy: COD is the only customer-visible payment method. Razorpay
  // integration code below is intentionally retained for future sandbox activation.
  const paymentMethod = 'COD';
  const submitLock = useRef(false);
  const [razorpayReady, setRazorpayReady] = useState(false);
  const [paymentAttemptKey, setPaymentAttemptKey] = useState('');

  useEffect(() => {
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
    // Remove legacy PII-bearing retry signatures immediately on checkout load,
    // while retaining the opaque key so an in-flight lost-response retry remains safe.
    try {
      const savedAttempt = JSON.parse(localStorage.getItem('looper-cod-checkout-attempt') || 'null');
      if (savedAttempt?.key) {
        localStorage.setItem('looper-cod-checkout-attempt', JSON.stringify({ key: savedAttempt.key }));
      } else if (savedAttempt) {
        localStorage.removeItem('looper-cod-checkout-attempt');
      }
    } catch {
      localStorage.removeItem('looper-cod-checkout-attempt');
    }
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (paymentMethod !== 'ONLINE') return;
    if (typeof window !== 'undefined' && typeof window.Razorpay === 'function') { setRazorpayReady(true); return; }
    const existing = document.querySelector('script[data-razorpay-checkout]');
    if (existing) {
      existing.addEventListener('load', () => setRazorpayReady(typeof window.Razorpay === 'function'), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.dataset.razorpayCheckout = 'true';
    script.onload = () => setRazorpayReady(typeof window.Razorpay === 'function');
    script.onerror = () => setMessage('Secure online payment could not be loaded. Please choose Cash on Delivery.');
    document.body.appendChild(script);
  }, [paymentMethod]);

  const total = items.reduce(
    (sum, p) =>
      sum + Number(p.sale_price || p.mrp || 0) * Number(p.quantity || 1),
    0
  );

  async function applyCoupon() {
    setPaymentAttemptKey('');
    const code = couponCode.trim().toUpperCase();
    if (!code) { setCouponMessage('Enter a coupon code.'); setCouponQuote(null); return; }
    if (!accessToken) { setCouponMessage('Sign in again to apply a coupon.'); return; }
    setCouponLoading(true); setCouponMessage(''); setCouponQuote(null);
    try {
      const response = await fetch('/api/coupons/validate', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + accessToken },
        body: JSON.stringify({ code, items: items.map(item => ({ id: item.id, quantity: Number(item.quantity || 1) })) })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Coupon could not be applied.');
      setCouponQuote(result.quote);
      setCouponMessage('Coupon applied successfully.');
    } catch (error) { setCouponMessage(error.message || 'Coupon could not be applied.'); }
    finally { setCouponLoading(false); }
  }

  function update(e) {
    setPaymentAttemptKey('');
    const value = e.target.name === 'pincode'
      ? e.target.value.replace(/\D/g, '').slice(0, 6)
      : e.target.name === 'phone'
        ? e.target.value.replace(/\D/g, '').slice(0, 10)
        : e.target.value;
    setForm({
      ...form,
      [e.target.name]: value
    });
  }

  async function placeOrder(e) {
    e.preventDefault();
    // Synchronous guard prevents two rapid submit events before React re-renders.
    if (submitLock.current) return;
    setMessage('');
    if (!items.length) { setMessage('Your shopping bag is empty.'); return; }
    if (!isValidIndianMobile(form.phone) || !isValidIndianPincode(form.pincode)) {
      setMessage('Enter a valid Indian 10-digit mobile number and 6-digit PIN code.'); return;
    }
    if (!form.name.trim() || !form.address.trim() || !form.city.trim() || !form.state.trim()) {
      setMessage('Complete your name and full Indian delivery address.'); return;
    }
    if (!accessToken) { setMessage('Please sign in again before checkout.'); return; }

    submitLock.current = true;
    setLoading(true);
    try {
      if (paymentMethod === 'ONLINE') {
        if (!razorpayReady || typeof window.Razorpay !== 'function') {
          throw new Error('Secure online payment is still loading. Please try again or choose Cash on Delivery.');
        }
        const attemptKey = paymentAttemptKey || (window.crypto?.randomUUID ? window.crypto.randomUUID() : '');
        if (!attemptKey) throw new Error('Secure payment retry key is unavailable. Please reload checkout.');
        if (!paymentAttemptKey) setPaymentAttemptKey(attemptKey);
        const createResponse = await fetch('/api/payments/create-order', {
          method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + accessToken },
          body: JSON.stringify({
            customer_name: form.name, phone: form.phone, email: form.email,
            address: form.address, city: form.city, state: form.state, pincode: form.pincode,
            items: items.map(item => ({ id: item.id, size: item.size, quantity: Number(item.quantity || 1) })),
            coupon_code: couponQuote?.code || null, idempotency_key: attemptKey,
          }),
        });
        const gateway = await createResponse.json();
        if (!createResponse.ok) throw new Error(gateway.error || 'Could not start secure online payment.');

        const modal = new window.Razorpay({
          key: gateway.key_id, amount: gateway.amount, currency: gateway.currency,
          name: 'LOOPER LEAP', description: 'Secure India order payment', order_id: gateway.gateway_order_id,
          prefill: { name: form.name, email: form.email, contact: form.phone },
          theme: { color: '#08b8e8' },
          handler: async payment => {
            setLoading(true); setMessage('Verifying your payment securely…');
            try {
              const verifyResponse = await fetch('/api/payments/verify', {
                method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + accessToken },
                body: JSON.stringify(payment),
              });
              const verified = await verifyResponse.json();
              if (!verifyResponse.ok) throw new Error(verified.error || 'Payment verification failed.');
              localStorage.removeItem('looper-cart'); setItems([]); setCouponQuote(null); setCouponCode('');
              setSuccess(true); setPaymentAttemptKey(''); setMessage('Payment confirmed. Your order ID: ' + (verified.order?.id || 'Confirmed'));
            } catch (error) { setMessage(error.message || 'Payment needs support review.'); }
            finally { setLoading(false); }
          },
          modal: { ondismiss: () => setMessage('Payment was not completed. Reserved stock will be released after the payment hold expires.') },
        });
        modal.on('payment.failed', event => setMessage((event.error?.description || 'Payment failed.') + ' Your stock hold remains available for a retry until it expires. You may retry payment.'));
        modal.open();
        return;
      }

      const codPayload = {
        customer_name: form.name, phone: form.phone, email: form.email,
        address: form.address, city: form.city, state: form.state, pincode: form.pincode,
        items, payment_method: 'COD', coupon_code: couponQuote?.code || null,
      };
      // Persist the key with its exact payload signature so a lost response/reload
      // retries the same database request instead of creating a second order.
      // Store only the opaque retry key in browser storage; never persist address,
      // phone, email, customer name or a reversible payload signature there.
      let savedAttempt = null;
      try { savedAttempt = JSON.parse(localStorage.getItem('looper-cod-checkout-attempt') || 'null'); } catch {}
      const idempotencyKey = savedAttempt?.key || (window.crypto?.randomUUID ? window.crypto.randomUUID() : '');
      if (!idempotencyKey) throw new Error('Secure order retry protection is unavailable in this browser. Please use an updated browser.');
      // Upgrade legacy records that may contain the old PII-bearing signature.
      localStorage.setItem('looper-cod-checkout-attempt', JSON.stringify({ key: idempotencyKey }));
      const response = await fetch('/api/orders', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + accessToken },
        body: JSON.stringify({ ...codPayload, idempotency_key: idempotencyKey }),
      });
      const result = await response.json();
      if (!response.ok) {
        // A 409 means the same key was retried with changed intent or stale stock.
        // Clear it so the next deliberate submission can start a fresh attempt.
        if (response.status === 409) localStorage.removeItem('looper-cod-checkout-attempt');
        throw new Error(result.error || 'Order failed.');
      }
      localStorage.removeItem('looper-cart'); localStorage.removeItem('looper-cod-checkout-attempt'); setItems([]); setCouponQuote(null); setCouponCode(''); setSuccess(true);
      setMessage('Your order has been placed successfully! Order ID: ' + (result.order?.id || 'Confirmed'));
    } catch (error) { setMessage(error.message || 'Something went wrong.'); }
    finally { setLoading(false); submitLock.current = false; }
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
                onChange={update}
                autoComplete="name"
                required
                style={inputStyle}
              />

              <input
                type="tel"
                name="phone"
                placeholder="10 Digit Mobile Number"
                value={form.phone}
                onChange={update}
                inputMode="numeric"
                autoComplete="tel-national"
                required
                pattern="[6-9][0-9]{9}"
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
                pattern="[1-9][0-9]{5}"
                maxLength={6}
                style={inputStyle}
              />

              <h3>Payment Method</h3>
              <div style={{ display: 'grid', gap: 10, marginBottom: 20 }}>
                <label style={{ display: 'flex', gap: 10, alignItems: 'center', padding: 14, border: paymentMethod === 'COD' ? '2px solid #08b8e8' : '1px solid #dfe5e8', borderRadius: 10, background: '#fff' }}>
                  <input type="radio" name="payment_method" value="COD" checked={paymentMethod === 'COD'} />
                  <span><strong>Cash on Delivery</strong><small style={{ display: 'block', color: '#667085' }}>Pay when your order is delivered.</small></span>
                </label>
              </div>

              <button
                type="submit"
                className="kids-button"
                disabled={loading}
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
              <div style={{ margin: '14px 0', padding: 14, background: '#fff', borderRadius: 12 }}>
                <label htmlFor="coupon-code" style={{ display: 'block', fontWeight: 700, marginBottom: 8 }}>Coupon code</label>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input id="coupon-code" value={couponCode} onChange={e => { setCouponCode(e.target.value.toUpperCase().slice(0, 32)); setCouponQuote(null); setCouponMessage(''); setPaymentAttemptKey(''); }} placeholder="Enter coupon code" maxLength={32} style={{ ...inputStyle, flex: '1 1 130px', minWidth: 0, marginBottom: 0 }} />
                  <button type="button" onClick={applyCoupon} disabled={couponLoading || !couponCode.trim()} className="kids-button">{couponLoading ? 'Checking…' : 'Apply'}</button>
                </div>
                {couponMessage && <p role="status" aria-live="polite" style={{ color: couponQuote ? '#16834c' : '#b42318', fontSize: 13 }}>{couponMessage}</p>}
              </div>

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

              {couponQuote && <p style={{ color: '#16834c' }}>Coupon discount: −₹{Number(couponQuote.discount_amount || 0).toLocaleString('en-IN')}</p>}
              <h2 style={{ color: '#239b70' }}>
                Total: ₹{Number(couponQuote?.final_total ?? total).toLocaleString('en-IN')}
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
