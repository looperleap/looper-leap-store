'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import StoreHeader from '@/components/StoreHeader';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

const STATUSES = ['Placed', 'Confirmed', 'Processing', 'Packed', 'Shipped', 'Delivered'];

function money(value) {
  return '₹' + Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

export default function CustomerOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [message, setMessage] = useState('');
  const [signedIn, setSignedIn] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setMessage('');
    try {
      const { data } = await getSupabaseBrowserClient().auth.getSession();
      const token = data?.session?.access_token;
      if (!token) {
        setSignedIn(false);
        setOrders([]);
        return;
      }
      setSignedIn(true);
      const response = await fetch('/api/account/orders', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store'
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load orders.');
      setOrders(result.orders || []);
    } catch (error) {
      setMessage(error.message || 'Could not load orders.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadOrders(); }, [loadOrders]);

  async function cancelOrder(order) {
    if (!window.confirm('Cancel this order? Stock will be restored after the cancellation is confirmed.')) return;
    setBusyId(order.id);
    setMessage('');
    try {
      const { data } = await getSupabaseBrowserClient().auth.getSession();
      const response = await fetch('/api/account/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data?.session?.access_token || ''}` },
        body: JSON.stringify({ order_id: order.id })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Cancellation failed.');
      setMessage('Order cancelled successfully.');
      await loadOrders();
    } catch (error) {
      setMessage(error.message || 'Cancellation failed.');
    } finally {
      setBusyId('');
    }
  }

  return (
    <main className="kids-store" style={{ minHeight: '100vh', background: '#f7f8f6', color: '#202522' }}>
      <StoreHeader />
      <section style={{ maxWidth: 1050, margin: '0 auto', padding: '34px 18px 70px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <div><p style={{ color: '#078fb6', fontSize: 11, fontWeight: 800, letterSpacing: 2 }}>MY ACCOUNT</p><h1 style={{ margin: 0, fontSize: 30 }}>My Orders</h1></div>
          <Link href="/account" style={{ color: '#087fa0', fontWeight: 700 }}>Account profile</Link>
        </div>
        {message && <p role="status" style={{ padding: 12, background: '#fff8e8', border: '1px solid #f0dfb5', borderRadius: 8 }}>{message}</p>}
        {loading ? <p style={{ padding: 30 }}>Loading your orders…</p> : !signedIn ? (
          <div style={{ marginTop: 22, padding: 28, background: '#fff', border: '1px solid #e6e9e4' }}>
            <h2>Sign in to view your orders</h2><Link href="/account" style={{ color: '#087fa0', fontWeight: 800 }}>Go to sign in →</Link>
          </div>
        ) : !orders.length ? (
          <div style={{ marginTop: 22, padding: 28, background: '#fff', border: '1px solid #e6e9e4' }}>
            <h2>No orders yet</h2><p>Your placed orders will appear here.</p><Link href="/shop" style={{ color: '#087fa0', fontWeight: 800 }}>Start shopping →</Link>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 14, marginTop: 22 }}>
            {orders.map(order => {
              const status = order.status || 'Placed';
              const canCancel = ['Placed', 'Confirmed'].includes(status);
              const activeStep = STATUSES.indexOf(status);
              return <article key={order.id} style={{ background: '#fff', border: '1px solid #e5e9e4', borderRadius: 12, padding: '18px clamp(14px,3vw,24px)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                  <div><b>Order #{String(order.id).slice(0, 8).toUpperCase()}</b><div style={{ color: '#778078', fontSize: 12, marginTop: 5 }}>{new Date(order.created_at).toLocaleString('en-IN')}</div></div>
                  <div style={{ textAlign: 'right' }}><b style={{ fontSize: 20 }}>{money(order.total_amount)}</b><div style={{ color: '#087fa0', fontWeight: 800, fontSize: 12 }}>{status}</div></div>
                </div>
                {status !== 'Cancelled' && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6,minmax(0,1fr))', gap: 5, margin: '20px 0 14px' }}>
                  {STATUSES.map((step, index) => <div key={step} style={{ textAlign: 'center', color: index <= activeStep ? '#087fa0' : '#a3aaa4', fontSize: 10, fontWeight: 700 }}>
                    <div style={{ height: 5, borderRadius: 8, background: index <= activeStep ? '#08b8e8' : '#e8ece8', marginBottom: 7 }} />{step}
                  </div>)}
                </div>}
                <div style={{ borderTop: '1px solid #edf0ec', paddingTop: 12 }}>
                  {(Array.isArray(order.items) ? order.items : []).map((item, index) => <div key={item.id + '-' + item.size + '-' + index} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '5px 0', fontSize: 13 }}>
                    <span>{item.name || 'Product'} · {item.size || '—'} × {item.quantity || 1}</span><b>{money(Number(item.sale_price || 0) * Number(item.quantity || 1))}</b>
                  </div>)}
                </div>
                <p style={{ color: '#737d75', fontSize: 12, marginBottom: 0 }}>Delivery: {[order.address, order.city, order.state, order.pincode].filter(Boolean).join(', ')}</p>
                {(order.carrier_name || order.tracking_number || order.estimated_delivery) && <div style={{ marginTop: 12, padding: 13, border: '1px solid #dce9e8', borderRadius: 9, background: '#f8fcfb' }}>
                  <b style={{ fontSize: 13 }}>Shipment details</b>
                  {order.carrier_name && <p style={{ margin: '6px 0 0', fontSize: 13 }}>Courier: <b>{order.carrier_name}</b></p>}
                  {order.tracking_number && <p style={{ margin: '6px 0 0', fontSize: 13 }}>Tracking number: <b>{order.tracking_number}</b></p>}
                  {order.tracking_number && <p style={{ margin: '4px 0 0', fontSize: 13 }}>Tracking reference: <b>{order.tracking_number}</b></p>}
                  {order.estimated_delivery && <p style={{ margin: '4px 0 0', fontSize: 13 }}>Estimated delivery: <b>{new Date(order.estimated_delivery + 'T00:00:00').toLocaleDateString('en-IN')}</b></p>}
                  {order.shipped_at && <p style={{ margin: '4px 0 0', fontSize: 12, color: '#737d75' }}>Shipped on {new Date(order.shipped_at).toLocaleDateString('en-IN')}</p>}
                  {order.delivered_at && <p style={{ margin: '4px 0 0', fontSize: 12, color: '#087a48' }}>Delivered on {new Date(order.delivered_at).toLocaleDateString('en-IN')}</p>}
                  {order.tracking_url && <a href={order.tracking_url} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', marginTop: 8, color: '#087fa0', fontWeight: 800, fontSize: 13 }}>Track shipment ↗</a>}
                </div>}
                {canCancel && <p style={{ marginTop: 14, fontSize: 12, color: '#737d75' }}>Need to cancel this order? Please contact <a href="mailto:looperleap@gmail.com" style={{ color: '#087fa0', fontWeight: 800 }}>customer support</a>. Online self-service cancellation will be enabled after stock-restoration setup.</p>}
              </article>;
            })}
          </div>
        )}
      </section>
    </main>
  );
}
