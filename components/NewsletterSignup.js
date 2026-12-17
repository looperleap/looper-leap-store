'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

export default function NewsletterSignup() {
  const [session, setSession] = useState(null);
  const [consent, setConsent] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const supabase = getSupabaseBrowserClient();
    const { data } = await supabase.auth.getSession();
    setSession(data.session || null);
    if (data.session?.user?.email_confirmed_at) {
      const response = await fetch('/api/newsletter', { headers: { Authorization: 'Bearer ' + data.session.access_token }, cache: 'no-store' });
      if (response.ok) setSubscribed(Boolean((await response.json()).subscribed));
    }
  }

  useEffect(() => { refresh().catch(() => {}); }, []);

  async function changeSubscription(method) {
    if (!session?.access_token) { setMessage('Please sign in to manage your newsletter preferences.'); return; }
    if (method === 'POST' && !consent) { setMessage('Please tick the consent box before subscribing.'); return; }
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/newsletter', {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token },
        body: method === 'POST' ? JSON.stringify({ consent: true }) : undefined
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not update your preference.');
      setSubscribed(method === 'POST');
      setMessage(method === 'POST' ? 'You are subscribed to LOOPER LEAP marketing updates.' : 'You have been unsubscribed. You can resubscribe any time.');
    } catch (error) { setMessage(error.message || 'Could not update your preference.'); }
    finally { setBusy(false); }
  }

  return (
    <div style={{ marginTop: 18, maxWidth: 430 }}>
      {!session ? <p><Link href="/account" className="ll-footer-cta">SIGN IN TO SUBSCRIBE ↗</Link></p> : !session.user?.email_confirmed_at ? <p>Please verify your account email before subscribing.</p> : subscribed ? (
        <button type="button" onClick={() => changeSubscription('DELETE')} disabled={busy} className="ll-footer-cta" style={{ cursor: 'pointer' }}>{busy ? 'PLEASE WAIT…' : 'UNSUBSCRIBE FROM EMAIL UPDATES'}</button>
      ) : (
        <>
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 9, fontSize: 12, lineHeight: 1.6 }}>
            <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
            I agree to receive LOOPER LEAP product news, collection launches and promotional emails at my verified account email. I can unsubscribe at any time.
          </label>
          <button type="button" onClick={() => changeSubscription('POST')} disabled={busy || !consent} className="ll-footer-cta" style={{ marginTop: 12, cursor: busy || !consent ? 'not-allowed' : 'pointer', opacity: busy || !consent ? .55 : 1 }}>{busy ? 'SAVING…' : 'SUBSCRIBE TO UPDATES ↗'}</button>
        </>
      )}
      {message && <p role="status" aria-live="polite" style={{ fontSize: 12, marginTop: 10 }}>{message}</p>}
    </div>
  );
}
