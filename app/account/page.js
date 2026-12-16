'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import BrandWordmark from '@/components/BrandWordmark';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

const inputStyle = { width: '100%', boxSizing: 'border-box', padding: 13, border: '1px solid #d9e2ec', borderRadius: 10, marginTop: 6, marginBottom: 14, fontSize: 15 };

export default function AccountPage() {
  const [mode, setMode] = useState('signup');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [user, setUser] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try {
      const supabase = getSupabaseBrowserClient();
      supabase.auth.getUser().then(({ data }) => setUser(data.user || null));
      const { data } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user || null));
      return () => data.subscription.unsubscribe();
    } catch (error) { setMessage(error.message); }
  }, []);

  async function submit(event) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      const supabase = getSupabaseBrowserClient();
      if (mode === 'signup') {
        if (!name.trim() || !/^[0-9]{10}$/.test(phone)) throw new Error('Enter your name and a valid 10-digit mobile number.');
        const { data, error } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(), password,
          options: { data: { full_name: name.trim(), phone: phone.trim() } }
        });
        if (error) throw error;
        if (data.session) setUser(data.user);
        setMessage(data.session ? 'Account created successfully. You are signed in.' : 'Account created. Please verify your email using the link sent to your inbox, then sign in.');
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
        if (error) throw error;
        setUser(data.user); setMessage('Login successful.');
      }
    } catch (error) { setMessage(error.message || 'Could not continue.'); }
    finally { setBusy(false); }
  }

  async function logout() {
    try { await getSupabaseBrowserClient().auth.signOut(); setUser(null); setMessage('You have signed out.'); }
    catch (error) { setMessage(error.message); }
  }

  const meta = user?.user_metadata || {};
  return <main className="kids-store" style={{ minHeight: '100vh', background: '#f5f8fb', padding: 20 }}>
    <header style={{ maxWidth: 1100, margin: '0 auto 35px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <Link href="/"><BrandWordmark /></Link><Link href="/shop">Continue shopping</Link>
    </header>
    <section style={{ maxWidth: 460, margin: '35px auto', background: '#fff', borderRadius: 20, padding: 26, boxShadow: '0 8px 28px #12233b10' }}>
      {user ? <>
        <h1 style={{ marginTop: 0 }}>My Account</h1><p>Welcome, <b>{meta.full_name || user.email}</b></p>
        <p>Email: {user.email}</p><p>Mobile: {meta.phone || 'Not added'}</p>
        <button onClick={logout} style={buttonStyle}>Sign out</button>
        <p><Link href="/checkout">Continue to checkout →</Link></p>
      </> : <>
        <h1 style={{ marginTop: 0 }}>{mode === 'signup' ? 'Create your account' : 'Welcome back'}</h1>
        <p style={{ color: '#718096' }}>Sign in or create an account to purchase from LOOPER LEAP.</p>
        <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
          <button type="button" onClick={() => { setMode('signup'); setMessage(''); }} style={{ ...buttonStyle, background: mode === 'signup' ? '#08b8e8' : '#eef3f7' }}>Create account</button>
          <button type="button" onClick={() => { setMode('login'); setMessage(''); }} style={{ ...buttonStyle, background: mode === 'login' ? '#08b8e8' : '#eef3f7' }}>Login</button>
        </div>
        <form onSubmit={submit}>
          {mode === 'signup' && <>
            <label>Full name<input style={inputStyle} value={name} onChange={e => setName(e.target.value)} required /></label>
            <label>Mobile number<input style={inputStyle} type="tel" inputMode="numeric" maxLength={10} pattern="[0-9]{10}" value={phone} onChange={e => setPhone(e.target.value)} required /></label>
          </>}
          <label>Email address<input style={inputStyle} type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
          <label>Password<input style={inputStyle} type="password" minLength={8} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} required /></label>
          <button type="submit" disabled={busy} style={{ ...buttonStyle, width: '100%', background: '#08b8e8', opacity: busy ? .6 : 1 }}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Login'}</button>
        </form>
      </>}
      {message && <p role="status" style={{ marginTop: 16, color: '#24566a' }}>{message}</p>}
    </section>
  </main>;
}
const buttonStyle = { border: 0, borderRadius: 10, padding: '12px 15px', fontWeight: 800, cursor: 'pointer', color: '#102b36' };
