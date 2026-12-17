'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import StoreHeader from '@/components/StoreHeader';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

export default function ReturnsPage() {
  const [token, setToken] = useState('');
  const [orderId, setOrderId] = useState('');
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [existingReturns, setExistingReturns] = useState([]);

  useEffect(() => {
    getSupabaseBrowserClient().auth.getSession().then(async ({ data }) => {
      if (!data.session) window.location.replace('/account?next=/account/returns');
      else {
        setToken(data.session.access_token);
        const response = await fetch('/api/returns', { headers: { Authorization: 'Bearer ' + data.session.access_token }, cache: 'no-store' });
        const result = await response.json();
        if (response.ok) setExistingReturns(result.returns || []);
      }
    }).catch(() => setMessage('Please sign in to continue.'));
  }, []);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/returns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ order_id: orderId.trim(), reason: reason.trim() })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Return request failed.');
      setMessage('Return request submitted. Reference: ' + result.return_request.id);
      setExistingReturns(current => [result.return_request, ...current]);
      setOrderId('');
      setReason('');
    } catch (error) {
      setMessage(error.message || 'Could not submit your request.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="ll-storefront">
      <StoreHeader />
      <section className="section" style={{ maxWidth: 720, margin: '0 auto' }}>
        <h1 style={{ fontSize: 34 }}>Request a return</h1>
        <p className="muted">Returns can be requested for delivered orders linked to your signed-in account. Our team will review your request.</p>
        {existingReturns.length > 0 && <section style={{ margin: '20px 0', padding: 18, border: '1px solid #e8edf2', borderRadius: 12, background: '#fff' }}>
          <h2 style={{ fontSize: 20 }}>Your return requests</h2>
          {existingReturns.map(item => <article key={item.id} style={{ padding: '12px 0', borderTop: '1px solid #edf1f5' }}>
            <b>Order #{String(item.order_id).slice(0, 8).toUpperCase()}</b> · {item.status}
            <p style={{ margin: '6px 0', color: '#667085' }}>{item.reason}</p>
            {item.status === 'Refunded' && <p style={{ margin: 0 }}>Refund recorded: ₹{Number(item.refund_amount).toFixed(2)} · {item.refund_method} · Ref: {item.refund_reference}</p>}
          </article>)}
        </section>}
        <form onSubmit={submit} style={{ display: 'grid', gap: 14, maxWidth: 560, padding: 24, background: '#fff', border: '1px solid #e8edf2', borderRadius: 12 }}>
          <label>Order ID<input value={orderId} onChange={e => setOrderId(e.target.value)} required placeholder="Paste the order ID from your confirmation" style={fieldStyle} /></label>
          <label>Reason for return<textarea value={reason} onChange={e => setReason(e.target.value)} required minLength={10} maxLength={1000} rows={5} placeholder="Tell us why you would like to return this order" style={fieldStyle} /></label>
          <button className="kids-button" type="submit" disabled={busy || !token}>{busy ? 'Submitting…' : 'Submit return request'}</button>
          {message && <p role="status" aria-live="polite">{message}</p>}
        </form>
        <p><Link href="/account">← Back to my account</Link></p>
      </section>
    </main>
  );
}

const fieldStyle = { width: '100%', boxSizing: 'border-box', marginTop: 8, padding: 13, border: '1px solid #dce7ef', borderRadius: 8, font: 'inherit' };
