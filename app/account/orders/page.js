'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import StoreHeader from '@/components/StoreHeader';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { formatINR, canCustomerCancelOrder } from '@/lib/india-only.mjs';

export default function OrderHistoryPage() {
  const [orders, setOrders] = useState([]);
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [message, setMessage] = useState('');

  const loadOrders = useCallback(async (accessToken) => {
    const response = await fetch('/api/account/orders', { headers: { Authorization: 'Bearer ' + accessToken }, cache: 'no-store' });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not load your orders.');
    setOrders(result.orders || []);
  }, []);

  useEffect(() => {
    let active = true;
    getSupabaseBrowserClient().auth.getSession().then(async ({ data, error }) => {
      if (error) throw error;
      if (!data.session) { window.location.replace('/account?next=/account/orders'); return; }
      if (!active) return;
      setToken(data.session.access_token);
      await loadOrders(data.session.access_token);
    }).catch(error => { if (active) setMessage(error.message || 'Please sign in to view your orders.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [loadOrders]);

  async function cancelOrder(order) {
    if (!window.confirm('Cancel this order? Available stock will be restored if the cancellation is accepted.')) return;
    setBusyId(order.id); setMessage('');
    try {
      const response = await fetch('/api/orders/cancel', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ order_id: order.id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Order cancellation failed.');
      setMessage('Order cancelled successfully.');
      await loadOrders(token);
    } catch (error) { setMessage(error.message || 'Could not cancel this order.'); }
    finally { setBusyId(''); }
  }

  return (
    <main className="ll-storefront ll-account-orders-page">
      <StoreHeader />
      <section style={{ maxWidth: 1000, margin: '0 auto', padding: '42px 18px 70px' }}>
        <p className="ll-eyebrow">CUSTOMER ACCOUNT</p>
        <h1 style={{ fontSize: 'clamp(30px, 5vw, 44px)' }}>My Orders</h1>
        <p style={{ color: '#667085' }}>Your recent LOOPER LEAP orders and delivery progress.</p>
        {message && <p role="status" aria-live="polite" style={{ padding: 12, background: '#f4f8fa', border: '1px solid #dce7ed' }}>{message}</p>}
        {loading ? <p>Loading your orders…</p> : !orders.length ? (
          <div style={{ padding: 28, background: '#fff', border: '1px solid #e8edf2', textAlign: 'center' }}>
            <h2>No orders yet</h2><p>Your placed orders will appear here.</p><Link href="/shop" className="kids-button">Explore the collection</Link>
          </div>
        ) : orders.map(order => (
          <article key={order.id} style={{ marginTop: 16, padding: 20, background: '#fff', border: '1px solid #e8edf2', borderRadius: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div><strong>Order #{String(order.id).slice(0, 8).toUpperCase()}</strong><p style={{ margin: '5px 0', color: '#667085', fontSize: 13 }}>{new Date(order.created_at).toLocaleString('en-IN')}</p></div>
              <div style={{ textAlign: 'right' }}><strong>{formatINR(order.total_amount)}</strong><p style={{ margin: '5px 0', color: '#087fa0', fontWeight: 700 }}>{order.status || 'Placed'}</p></div>
            </div>
            <div style={{ borderTop: '1px solid #edf1f5', marginTop: 12, paddingTop: 12 }}>
              {(Array.isArray(order.items) ? order.items : []).map((item, index) => <p key={item.id + '-' + item.size + '-' + index} style={{ margin: '6px 0', color: '#475467', fontSize: 13 }}>{item.name} · {item.size} × {item.quantity}</p>)}
              <p style={{ color: '#667085', fontSize: 12 }}>Payment: {order.payment_method || 'COD'}{order.payment_status ? ' · ' + order.payment_status : ''}</p>
              {order.tracking_number && <p style={{ color: '#667085', fontSize: 12 }}>AWB / Tracking: {order.tracking_number}</p>}
            </div>
            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 14 }}>
              <Link href="/track-order" style={{ color: '#087fa0', fontWeight: 700 }}>Track order ↗</Link>
              {order.invoice_available && <Link href={'/account/orders/' + order.id + '/invoice'} style={{ color: '#087fa0', fontWeight: 700 }}>Download GST invoice ↗</Link>}
              {order.status === 'Delivered' && <Link href="/account/returns" style={{ color: '#087fa0', fontWeight: 700 }}>Request return ↗</Link>}
              {canCustomerCancelOrder(order.status) && <button type="button" disabled={busyId === order.id} onClick={() => cancelOrder(order)} style={{ border: '1px solid #d92d20', background: '#fff', color: '#b42318', padding: '8px 12px', borderRadius: 4 }}>{busyId === order.id ? 'Cancelling…' : 'Cancel order'}</button>}
            </div>
          </article>
        ))}
        <p style={{ marginTop: 24 }}><Link href="/account">← Back to account</Link></p>
      </section>
    </main>
  );
}
