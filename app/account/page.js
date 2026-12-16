'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import BrandWordmark from '@/components/BrandWordmark';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

const fieldStyle = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '14px 15px',
  border: '1px solid #deded9',
  borderRadius: 3,
  marginTop: 8,
  marginBottom: 18,
  fontSize: 14,
  color: '#202522',
  background: '#fff',
  outlineColor: '#08B8E8',
};
const labelStyle = {
  display: 'block',
  color: '#303632',
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: '0.09em',
  textTransform: 'uppercase',
};

export default function AccountPage() {
  const [mode, setMode] = useState('signup');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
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
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const supabase = getSupabaseBrowserClient();
      if (mode === 'signup') {
        if (!name.trim() || !/^[0-9]{10}$/.test(phone)) {
          throw new Error('Enter your full name and a valid 10-digit mobile number.');
        }
        if (password.length < 8) throw new Error('Create a password with at least 8 characters.');
        if (password !== confirmPassword) throw new Error('Password and Confirm Password do not match.');

        const { data, error } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: { data: { full_name: name.trim(), phone: phone.trim() } },
        });
        if (error) throw error;
        if (data.session) setUser(data.user);
        setMessage(data.session
          ? 'Your LOOPER LEAP account has been created. You are signed in.'
          : 'Account created. Please verify your email using the link sent to your inbox, then sign in.');
        setPassword('');
        setConfirmPassword('');
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });
        if (error) throw error;
        setUser(data.user);
        setMessage('Login successful.');
        setPassword('');
      }
    } catch (error) {
      setMessage(error.message || 'Could not continue. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    try {
      await getSupabaseBrowserClient().auth.signOut();
      setUser(null);
      setMessage('You have signed out.');
    } catch (error) { setMessage(error.message); }
  }

  const meta = user?.user_metadata || {};
  const tabStyle = (active) => ({
    flex: 1,
    padding: '13px 12px',
    border: active ? '1px solid #08B8E8' : '1px solid #e5e5e0',
    borderRadius: 2,
    background: active ? '#08B8E8' : '#fff',
    color: active ? '#10232a' : '#555d58',
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    cursor: 'pointer',
  });
  const submitStyle = {
    width: '100%',
    padding: '15px 18px',
    border: '1px solid #08B8E8',
    borderRadius: 2,
    background: '#08B8E8',
    color: '#10232a',
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: '0.1em',
    textTransform: 'uppercase',
    cursor: 'pointer',
    opacity: busy ? 0.65 : 1,
  };

  return (
    <main className="kids-store" style={{ minHeight: '100vh', padding: '0 20px 64px', background: '#f6f6f3', color: '#202522', fontFamily: 'Arial, Helvetica, sans-serif' }}>
      <header style={{ maxWidth: 1160, minHeight: 82, margin: '0 auto', padding: '16px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 18, borderBottom: '1px solid #e7e7e1', background: 'transparent' }}>
        <Link href="/" aria-label="LOOPER LEAP home"><BrandWordmark /></Link>
        <Link href="/shop" style={{ color: '#303632', fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>Continue shopping</Link>
      </header>

      <section style={{ maxWidth: 480, margin: '52px auto 0', padding: 'clamp(25px, 5vw, 42px)', background: '#fff', border: '1px solid #e8e8e2', borderRadius: 3, boxShadow: '0 12px 36px rgba(25, 32, 28, 0.045)' }}>
        {user ? (
          <>
            <p style={{ margin: '0 0 10px', color: '#08a4cf', fontSize: 10, fontWeight: 800, letterSpacing: '0.16em', textTransform: 'uppercase' }}>Customer account</p>
            <h1 style={{ margin: '0 0 20px', fontSize: 27, lineHeight: 1.2, fontWeight: 600, letterSpacing: '-0.04em' }}>My Account</h1>
            <p>Welcome, <b>{meta.full_name || user.email}</b></p>
            <p>Email: {user.email}</p>
            <p>Mobile: {meta.phone || 'Not added'}</p>
            <button type="button" onClick={logout} style={submitStyle}>Sign out</button>
            <p style={{ marginTop: 20 }}><Link href="/checkout" style={{ color: '#087fa0', fontWeight: 700 }}>Continue to checkout →</Link></p>
          </>
        ) : (
          <>
            <p style={{ margin: '0 0 10px', color: '#08a4cf', fontSize: 10, fontWeight: 800, letterSpacing: '0.16em', textTransform: 'uppercase' }}>LOOPER LEAP · Customer access</p>
            <h1 style={{ margin: '0 0 10px', color: '#202522', fontSize: 29, lineHeight: 1.15, fontWeight: 600, letterSpacing: '-0.045em' }}>
              {mode === 'signup' ? 'Create your account' : 'Welcome back'}
            </h1>
            <p style={{ margin: '0 0 27px', color: '#737a75', fontSize: 13, lineHeight: 1.7 }}>
              {mode === 'signup'
                ? 'Register to enjoy a simple and secure LOOPER LEAP shopping experience.'
                : 'Sign in with your registered email and account password.'}
            </p>

            <div style={{ display: 'flex', gap: 8, marginBottom: 25 }}>
              <button type="button" onClick={() => { setMode('signup'); setMessage(''); setPassword(''); setConfirmPassword(''); }} style={tabStyle(mode === 'signup')}>Create account</button>
              <button type="button" onClick={() => { setMode('login'); setMessage(''); setPassword(''); setConfirmPassword(''); }} style={tabStyle(mode === 'login')}>Login</button>
            </div>

            <form onSubmit={submit}>
              {mode === 'signup' && (
                <>
                  <label style={labelStyle}>Full name
                    <input style={fieldStyle} type="text" autoComplete="name" value={name} onChange={e => setName(e.target.value)} placeholder="Enter your full name" required />
                  </label>
                  <label style={labelStyle}>Mobile number
                    <input style={fieldStyle} type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} pattern="[0-9]{10}" value={phone} onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="10-digit mobile number" required />
                  </label>
                </>
              )}
              <label style={labelStyle}>Email address
                <input style={fieldStyle} type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required />
              </label>
              <label style={labelStyle}>{mode === 'signup' ? 'Create password' : 'Password'}
                <input style={fieldStyle} type="password" minLength={8} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} placeholder={mode === 'signup' ? 'Create a new password' : 'Enter your account password'} required />
              </label>
              {mode === 'signup' && (
                <>
                  <label style={labelStyle}>Confirm password
                    <input style={fieldStyle} type="password" minLength={8} autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Re-enter your new password" required />
                  </label>
                  <p style={{ margin: '-7px 0 20px', color: '#858b86', fontSize: 11, lineHeight: 1.6 }}>Create your own password for your LOOPER LEAP account. It is not your email password. Use at least 8 characters.</p>
                </>
              )}
              <button type="submit" disabled={busy} style={submitStyle}>
                {busy ? 'Please wait…' : mode === 'signup' ? 'Create my account' : 'Sign in'}
              </button>
            </form>
          </>
        )}
        {message && <p role="status" style={{ margin: '20px 0 0', padding: '12px 14px', border: '1px solid #dcebe7', background: '#f5faf8', color: '#315d50', fontSize: 12, lineHeight: 1.6 }}>{message}</p>}
      </section>
      <p style={{ margin: '22px auto 0', maxWidth: 480, color: '#929892', textAlign: 'center', fontSize: 10, letterSpacing: '0.05em' }}>SECURE CUSTOMER ACCOUNT · LOOPER LEAP</p>
    </main>
  );
}
