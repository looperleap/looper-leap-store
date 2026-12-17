'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import BrandWordmark from '@/components/BrandWordmark';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

const CATEGORIES = ['Baby', 'Boys', 'Girls', 'Maternity'];
const EMPTY = { id: '', code: '', discount_type: 'percentage', discount_value: '10', min_order: '0', max_discount: '', starts_at: '', expires_at: '', eligible_product_ids: '', eligible_categories: [], per_customer_limit: '1', total_usage_limit: '', active: true };
const field = { width: '100%', boxSizing: 'border-box', padding: 11, border: '1px solid #d9e2ec', borderRadius: 8, marginTop: 5, font: 'inherit' };
const panel = { background: '#fff', border: '1px solid #e8edf3', borderRadius: 14, padding: 18 };
const localDate = value => { if (!value) return ''; const date = new Date(value); if (!Number.isFinite(date.getTime())) return ''; return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

export default function AdminCouponsPage() {
  const [token, setToken] = useState('');
  const [coupons, setCoupons] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const headers = useCallback(() => ({ Authorization: 'Bearer ' + token }), [token]);

  const load = useCallback(async () => {
    if (!token) return;
    const [couponResponse, analyticsResponse] = await Promise.all([
      fetch('/api/admin/coupons', { headers: headers(), cache: 'no-store' }),
      fetch('/api/admin/marketing', { headers: headers(), cache: 'no-store' })
    ]);
    const couponData = await couponResponse.json();
    const analyticsData = await analyticsResponse.json();
    if (!couponResponse.ok) throw new Error(couponData.error || 'Could not load coupons.');
    setCoupons(couponData.coupons || []);
    setAnalytics(analyticsResponse.ok ? analyticsData : null);
    if (!analyticsResponse.ok) setMessage(analyticsData.error || 'Marketing analytics are awaiting the Stage 12 database migration.');
  }, [token, headers]);

  useEffect(() => {
    getSupabaseBrowserClient().auth.getSession().then(({ data }) => {
      if (!data.session) window.location.replace('/account');
      else setToken(data.session.access_token);
    }).catch(() => setMessage('Please sign in with an Admin account.'));
  }, []);

  useEffect(() => { if (token) load().catch(error => setMessage(error.message)); }, [token, load]);

  function update(name, value) { setForm(current => ({ ...current, [name]: value })); }

  function edit(coupon) {
    setForm({
      id: coupon.id, code: coupon.code, discount_type: coupon.discount_type,
      discount_value: String(coupon.discount_value), min_order: String(coupon.min_order || 0),
      max_discount: coupon.max_discount == null ? '' : String(coupon.max_discount),
      starts_at: localDate(coupon.starts_at), expires_at: localDate(coupon.expires_at),
      eligible_product_ids: (coupon.eligible_product_ids || []).join(', '),
      eligible_categories: coupon.eligible_categories || [],
      per_customer_limit: String(coupon.per_customer_limit || 1),
      total_usage_limit: coupon.total_usage_limit == null ? '' : String(coupon.total_usage_limit),
      active: Boolean(coupon.active)
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true); setMessage('');
    try {
      const payload = {
        ...form,
        starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : null,
        expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
        eligible_product_ids: form.eligible_product_ids.split(',').map(x => x.trim()).filter(Boolean)
      };
      const response = await fetch('/api/admin/coupons', {
        method: form.id ? 'PATCH' : 'POST',
        headers: { ...headers(), 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not save coupon.');
      setMessage('Coupon saved.');
      setForm(EMPTY);
      await load();
    } catch (error) { setMessage(error.message || 'Could not save coupon.'); }
    finally { setBusy(false); }
  }

  async function archive(coupon) {
    if (!window.confirm('Deactivate coupon ' + coupon.code + '? Existing redemption history will be preserved.')) return;
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/admin/coupons', { method: 'DELETE', headers: { ...headers(), 'Content-Type': 'application/json' }, body: JSON.stringify({ id: coupon.id }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not deactivate coupon.');
      setMessage('Coupon deactivated. Redemption history was preserved.');
      await load();
    } catch (error) { setMessage(error.message || 'Could not deactivate coupon.'); }
    finally { setBusy(false); }
  }

  return (
    <main style={{ minHeight: '100vh', background: '#f5f7fb', color: '#172536', padding: '22px clamp(14px, 4vw, 42px)' }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap', maxWidth: 1200, margin: '0 auto 22px' }}>
        <Link href="/admin"><BrandWordmark /></Link><Link href="/admin">← Back to Admin Dashboard</Link>
      </header>
      <div style={{ maxWidth: 1200, margin: '0 auto', display: 'grid', gap: 18 }}>
        <div><p style={{ color: '#087fa0', fontWeight: 800, letterSpacing: '.12em', fontSize: 11 }}>LOOPER LEAP · INDIA ONLY</p><h1 style={{ margin: '4px 0' }}>Coupons & Marketing</h1><p style={{ color: '#718096' }}>INR offers, customer usage limits and consent-based newsletter reporting.</p></div>
        {message && <p role="status" style={{ ...panel, borderColor: '#d7e8f0' }}>{message}</p>}
        <section style={panel}>
          <h2 style={{ marginTop: 0 }}>{form.id ? 'Edit coupon' : 'Create coupon'}</h2>
          <form onSubmit={save} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(210px,1fr))', gap: 13 }}>
            <label>Coupon code<input required maxLength={32} value={form.code} onChange={e => update('code', e.target.value.toUpperCase())} style={field} placeholder="WELCOME10" /></label>
            <label>Discount type<select value={form.discount_type} onChange={e => update('discount_type', e.target.value)} style={field}><option value="percentage">Percentage (%)</option><option value="fixed">Fixed amount (₹)</option></select></label>
            <label>Discount value<input type="number" min="0.01" step="0.01" required value={form.discount_value} onChange={e => update('discount_value', e.target.value)} style={field} /></label>
            <label>Minimum order (₹)<input type="number" min="0" step="0.01" value={form.min_order} onChange={e => update('min_order', e.target.value)} style={field} /></label>
            <label>Maximum discount (₹)<input type="number" min="0.01" step="0.01" value={form.max_discount} onChange={e => update('max_discount', e.target.value)} style={field} placeholder="No cap" /></label>
            <label>Start date<input type="datetime-local" value={form.starts_at} onChange={e => update('starts_at', e.target.value)} style={field} /></label>
            <label>End date<input type="datetime-local" value={form.expires_at} onChange={e => update('expires_at', e.target.value)} style={field} /></label>
            <label>Per-customer limit<input type="number" min="1" max="100" value={form.per_customer_limit} onChange={e => update('per_customer_limit', e.target.value)} style={field} /></label>
            <label>Total usage limit<input type="number" min="1" value={form.total_usage_limit} onChange={e => update('total_usage_limit', e.target.value)} style={field} placeholder="Unlimited" /></label>
            <label style={{ gridColumn: '1 / -1' }}>Eligible product IDs (comma separated UUIDs; leave blank for all)<input value={form.eligible_product_ids} onChange={e => update('eligible_product_ids', e.target.value)} style={field} /></label>
            <div style={{ gridColumn: '1 / -1' }}><b>Eligible categories</b><div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 9 }}>{CATEGORIES.map(category => <label key={category} style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={form.eligible_categories.includes(category)} onChange={e => update('eligible_categories', e.target.checked ? [...form.eligible_categories, category] : form.eligible_categories.filter(x => x !== category))} />{category}</label>)}</div><small style={{ color: '#718096' }}>If both product IDs and categories are empty, all active products qualify. If both are set, an item must match both rules.</small></div>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={form.active} onChange={e => update('active', e.target.checked)} />Active coupon</label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'end' }}><button disabled={busy} className="kids-button" type="submit">{busy ? 'Saving…' : form.id ? 'Save changes' : 'Create coupon'}</button>{form.id && <button type="button" disabled={busy} onClick={() => setForm(EMPTY)}>Cancel edit</button>}</div>
          </form>
        </section>
        <section style={panel}>
          <h2 style={{ marginTop: 0 }}>Coupon list</h2>
          {coupons.map(coupon => <article key={coupon.id} style={{ borderTop: '1px solid #edf1f5', padding: '13px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div><b>{coupon.code}</b> · {coupon.discount_type === 'percentage' ? coupon.discount_value + '%' : '₹' + coupon.discount_value} <span style={{ color: coupon.active ? '#087a48' : '#9a3412' }}>{coupon.active ? 'Active' : 'Inactive'}</span><div style={{ color: '#718096', fontSize: 12 }}>Used {coupon.usage_count || 0}{coupon.total_usage_limit ? ' / ' + coupon.total_usage_limit : ''} · Min ₹{coupon.min_order || 0} · Per customer {coupon.per_customer_limit || 1}</div></div>
            <div style={{ display: 'flex', gap: 8 }}><button type="button" onClick={() => edit(coupon)} disabled={busy}>Edit</button><button type="button" onClick={() => archive(coupon)} disabled={busy || !coupon.active}>Deactivate</button></div>
          </article>)}
          {!coupons.length && <p style={{ color: '#718096' }}>No coupons found, or database migration is pending.</p>}
        </section>
        <section style={panel}>
          <h2 style={{ marginTop: 0 }}>Marketing analytics</h2>
          {analytics ? <><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', gap: 12 }}>
            <Metric label="Active newsletter subscribers" value={analytics.summary.active_subscribers} />
            <Metric label="Subscriber records" value={analytics.summary.subscriber_records} />
            <Metric label="Coupon redemptions" value={analytics.summary.coupon_redemptions} />
          </div><h3>Recent marketing events</h3>{analytics.events.slice(0, 30).map((event, index) => <div key={event.order_id || event.coupon_id || event.created_at + index} style={{ borderTop: '1px solid #edf1f5', padding: 9, fontSize: 13 }}>{event.event_type} · {event.email || '—'} · {new Date(event.created_at).toLocaleString('en-IN')}</div>)}</> : <p style={{ color: '#718096' }}>Analytics will be available after the Stage 12 database migration is applied.</p>}
        </section>
      </div>
    </main>
  );
}

function Metric({ label, value }) { return <div style={{ padding: 15, background: '#f5f8fb', borderRadius: 10 }}><div style={{ color: '#718096', fontSize: 12 }}>{label}</div><strong style={{ fontSize: 25 }}>{Number(value || 0).toLocaleString('en-IN')}</strong></div>; }
