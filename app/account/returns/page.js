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

  useEffect(() => {
    getSupabaseBrowserClient().auth.getSession().then(({ data }) => {
      if (!data.session) window.location.replace('/account?next=/account/returns');
      else setToken(data.session.access_token);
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
