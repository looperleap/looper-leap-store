'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import BrandWordmark from '@/components/BrandWordmark';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

const inputStyle = {
  width: '100%', boxSizing: 'border-box', padding: '14px 15px',
  border: '1px solid #deded9', borderRadius: 3, marginTop: 8, marginBottom: 18,
  fontSize: 14, color: '#202522', background: '#fff', outlineColor: '#08B8E8',
};
const labelStyle = {
  display: 'block', color: '#303632', fontSize: 11, fontWeight: 700,
  letterSpacing: '0.09em', textTransform: 'uppercase',
};

export default function ResetPasswordPage() {
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('Checking your secure reset link…');
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let active = true;
    async function prepareRecovery() {
      try {
        const supabase = getSupabaseBrowserClient();
        const url = new URL(window.location.href);
        const tokenHash = url.searchParams.get('token_hash');
        const type = url.searchParams.get('type');
        const code = url.searchParams.get('code');
        const hash = new URLSearchParams(url.hash.replace(/^#/, ''));
        const accessToken = hash.get('access_token');
        const refreshToken = hash.get('refresh_token');

        if (tokenHash && type === 'recovery') {
          const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' });
          if (error) throw error;
        } else if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
        } else if (accessToken && refreshToken && hash.get('type') === 'recovery') {
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (error) throw error;
        } else {
          const { data, error } = await supabase.auth.getSession();
          if (error) throw error;
          if (!data.session) throw new Error('This password reset link is missing or has expired. Please request a new reset email.');
        }

        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (!data.session) throw new Error('Your reset session could not be verified. Please request a new reset email.');
        if (active) {
          setReady(true);
          setMessage('');
          window.history.replaceState({}, document.title, '/admin/reset-password');
        }
      } catch (error) {
        if (active) setMessage(error.message || 'This reset link is invalid or expired. Please request a new one.');
      }
    }
    prepareRecovery();
    return () => { active = false; };
  }, []);

  async function submit(event) {
    event.preventDefault();
    setMessage('');
    if (password.length < 8) {
      setMessage('Password must contain at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setMessage('Password and Confirm Password do not match.');
      return;
    }
    setBusy(true);
    try {
      const { error } = await getSupabaseBrowserClient().auth.updateUser({ password });
      if (error) throw error;
      await getSupabaseBrowserClient().auth.signOut();
      setSuccess(true);
      setPassword('');
      setConfirmPassword('');
      setMessage('Your admin password has been updated. Please sign in using your new password.');
    } catch (error) {
      setMessage(error.message || 'Could not update your password. Please request a new reset link.');
    } finally {
      setBusy(false);
    }
  }

  const buttonStyle = {
    width: '100%', padding: '15px 18px', border: '1px solid #08B8E8', borderRadius: 2,
    background: '#08B8E8', color: '#10232a', fontSize: 11, fontWeight: 800,
    letterSpacing: '0.1em', textTransform: 'uppercase', cursor: 'pointer', opacity: busy ? 0.65 : 1,
  };

  return (
    <main style={{ minHeight: '100vh', padding: '0 20px 64px', background: '#f6f6f3', color: '#202522', fontFamily: 'Arial, Helvetica, sans-serif' }}>
      <header style={{ maxWidth: 1160, minHeight: 82, margin: '0 auto', padding: '16px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 18, borderBottom: '1px solid #e7e7e1' }}>
        <Link href="/" aria-label="LOOPER LEAP home"><BrandWordmark /></Link>
        <Link href="/admin" style={{ color: '#303632', fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>Back to admin login</Link>
      </header>
      <section style={{ maxWidth: 500, margin: '52px auto 0', padding: 'clamp(25px, 5vw, 42px)', background: '#fff', border: '1px solid #e8e8e2', borderRadius: 3, boxShadow: '0 12px 36px rgba(25, 32, 28, 0.045)' }}>
        <p style={{ margin: '0 0 10px', color: '#08a4cf', fontSize: 10, fontWeight: 800, letterSpacing: '0.16em', textTransform: 'uppercase' }}>LOOPER LEAP · Admin security</p>
        <h1 style={{ margin: '0 0 10px', fontSize: 29, fontWeight: 600 }}>Create a new password</h1>
        <p style={{ margin: '0 0 25px', color: '#737a75', fontSize: 13, lineHeight: 1.7 }}>Choose a new password for your LOOPER LEAP admin account. Use at least 8 characters.</p>
        {ready && !success ? (
          <form onSubmit={submit}>
            <label style={labelStyle}>New password<input style={inputStyle} type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={8} autoComplete="new-password" required /></label>
            <label style={labelStyle}>Confirm new password<input style={inputStyle} type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} minLength={8} autoComplete="new-password" required /></label>
            <button type="submit" disabled={busy} style={buttonStyle}>{busy ? 'Updating password…' : 'Update password'}</button>
          </form>
        ) : null}
        {message ? <p role="status" style={{ marginTop: 18, padding: 13, background: success ? '#eef8f1' : '#f5f6f4', color: success ? '#176b38' : '#4b554e', fontSize: 13, lineHeight: 1.6 }}>{message}</p> : null}
        {success ? <Link href="/admin" style={{ display: 'block', marginTop: 20, textAlign: 'center', color: '#087fa0', fontSize: 12, fontWeight: 700 }}>Return to admin login →</Link> : null}
        {!ready && !success && message.toLowerCase().includes('expired') ? <Link href="/admin" style={{ display: 'block', marginTop: 20, textAlign: 'center', color: '#087fa0', fontSize: 12, fontWeight: 700 }}>Request another admin reset email →</Link> : null}
      </section>
    </main>
  );
}
