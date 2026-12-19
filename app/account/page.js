'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import StoreHeader from '@/components/StoreHeader';
import BrandWordmark from '@/components/BrandWordmark';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { isValidIndianMobile, isValidIndianPincode } from '@/lib/india-only.mjs';

const fieldStyle = {
  width: '100%', boxSizing: 'border-box', padding: '14px 15px',
  border: '1px solid #deded9', borderRadius: 3, marginTop: 8, marginBottom: 18,
  fontSize: 14, color: '#202522', background: '#fff', outlineColor: '#08B8E8',
};
const labelStyle = {
  display: 'block', color: '#303632', fontSize: 11, fontWeight: 700,
  letterSpacing: '0.09em', textTransform: 'uppercase',
};

const emptyAddress = { address: '', city: '', state: '', pincode: '' };

export default function AccountPage() {
  const [mode, setMode] = useState('signup');
  const [resetStep, setResetStep] = useState('email');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [user, setUser] = useState(null);
  const [address, setAddress] = useState(emptyAddress);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try {
      const supabase = getSupabaseBrowserClient();
      supabase.auth.getUser().then(({ data }) => {
        const current = data.user || null;
        setUser(current);
        if (current) {
          const meta = current.user_metadata || {};
          setName(meta.full_name || '');
          setPhone(meta.phone || '');
          setAddress({
            address: meta.delivery_address || '',
            city: meta.delivery_city || '',
            state: meta.delivery_state || '',
            pincode: meta.delivery_pincode || '',
          });
        }
      });
      const { data } = supabase.auth.onAuthStateChange((_event, session) => {
        const current = session?.user || null;
        setUser(current);
        if (current) {
          const meta = current.user_metadata || {};
          setName(meta.full_name || '');
          setPhone(meta.phone || '');
          setAddress({
            address: meta.delivery_address || '',
            city: meta.delivery_city || '',
            state: meta.delivery_state || '',
            pincode: meta.delivery_pincode || '',
          });
        }
      });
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
        if (!name.trim() || !isValidIndianMobile(phone)) throw new Error('Enter your full name and a valid 10-digit mobile number.');
        if (password.length < 8) throw new Error('Create a password with at least 8 characters.');
        if (password !== confirmPassword) throw new Error('Password and Confirm Password do not match.');
        const { data, error } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(), password,
          options: { data: { full_name: name.trim(), phone: phone.trim() } },
        });
        if (error) throw error;
        if (data.session) setUser(data.user);
        setMessage(data.session ? 'Your account has been created.' : 'Account created. Please verify your email using the link sent to your inbox, then sign in.');
        setPassword('');
        setConfirmPassword('');
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
        if (error) throw error;
        setUser(data.user);
        setMessage('Login successful.');
        setPassword('');
      }
    } catch (error) { setMessage(error.message || 'Could not continue. Please try again.'); }
    finally { setBusy(false); }
  }

  async function signInWithGoogle() {
    setBusy(true);
    setMessage('');
    try {
      const { error } = await getSupabaseBrowserClient().auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/account`,
          queryParams: { prompt: 'select_account' },
        },
      });
      if (error) throw error;
    } catch (error) {
      setMessage(error.message || 'Google sign-in could not be started. Please try again.');
      setBusy(false);
    }
  }

  async function sendRecoveryOtp(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const { error } = await getSupabaseBrowserClient().auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: `${window.location.origin}/reset-password` });
      if (error) throw error;
      setResetStep('otp');
      setMessage('A password reset code has been sent to your email address.');
    } catch (error) { setMessage(error.message || 'Could not send reset code.'); }
    finally { setBusy(false); }
  }

  async function verifyOtpAndReset(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      if (password.length < 8) throw new Error('Create a password with at least 8 characters.');
      if (password !== confirmPassword) throw new Error('Password and Confirm Password do not match.');
      const supabase = getSupabaseBrowserClient();
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(), token: otp.trim(), type: 'recovery',
      });
      if (verifyError) throw verifyError;
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      setMode('login');
      setResetStep('email');
      setOtp('');
      setPassword('');
      setConfirmPassword('');
      setMessage('Password reset successfully. Please sign in with your new password.');
    } catch (error) { setMessage(error.message || 'Could not reset password.'); }
    finally { setBusy(false); }
  }

  async function saveProfile(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      if (!name.trim() || !isValidIndianMobile(phone)) throw new Error('Enter a valid name and 10-digit mobile number.');
      if (!address.address.trim() || !address.city.trim() || !address.state.trim() || !isValidIndianPincode(address.pincode)) {
        throw new Error('Enter the complete delivery address and a valid 6-digit PIN code.');
      }
      const { data, error } = await getSupabaseBrowserClient().auth.updateUser({
        data: {
          full_name: name.trim(), phone: phone.trim(),
          delivery_address: address.address.trim(), delivery_city: address.city.trim(),
          delivery_state: address.state.trim(), delivery_pincode: address.pincode.trim(),
        },
      });
      if (error) throw error;
      setUser(data.user);
      setMessage('Your profile and delivery address have been saved.');
    } catch (error) { setMessage(error.message || 'Could not save your profile.'); }
    finally { setBusy(false); }
  }

  async function logout() {
    try { await getSupabaseBrowserClient().auth.signOut(); setUser(null); setMessage('You have signed out.'); }
    catch (error) { setMessage(error.message); }
  }

  const tabStyle = active => ({
    flex: 1, padding: '13px 12px', border: active ? '1px solid #08B8E8' : '1px solid #e5e5e0',
    borderRadius: 2, background: active ? '#08B8E8' : '#fff', color: active ? '#10232a' : '#555d58',
    fontSize: 11, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', cursor: 'pointer',
  });
  const submitStyle = {
    width: '100%', padding: '15px 18px', border: '1px solid #08B8E8', borderRadius: 2,
    background: '#08B8E8', color: '#10232a', fontSize: 11, fontWeight: 800,
    letterSpacing: '0.1em', textTransform: 'uppercase', cursor: 'pointer', opacity: busy ? 0.65 : 1,
  };
  const input = (value, onChange, placeholder, props = {}) => (
    <input style={fieldStyle} value={value} onChange={onChange} placeholder={placeholder} {...props} />
  );

  return (
    <main className="kids-store" style={{ minHeight: '100vh', padding: '0 20px 64px', background: '#f6f6f3', color: '#202522', fontFamily: 'Arial, Helvetica, sans-serif' }}>
      <header style={{ maxWidth: 1160, minHeight: 82, margin: '0 auto', padding: '16px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 18, borderBottom: '1px solid #e7e7e1', background: 'transparent' }}>
        <Link href="/" aria-label="LOOPER LEAP home"><BrandWordmark /></Link>
        <Link href="/shop" style={{ color: '#303632', fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>Continue shopping</Link>
      </header>

      <section style={{ maxWidth: 500, margin: '52px auto 0', padding: 'clamp(25px, 5vw, 42px)', background: '#fff', border: '1px solid #e8e8e2', borderRadius: 3, boxShadow: '0 12px 36px rgba(25, 32, 28, 0.045)' }}>
        {user ? (
          <>
            <p style={{ margin: '0 0 10px', color: '#08a4cf', fontSize: 10, fontWeight: 800, letterSpacing: '0.16em', textTransform: 'uppercase' }}>Customer account</p>
            <h1 style={{ margin: '0 0 20px', fontSize: 27, fontWeight: 600 }}>My Account</h1>
            <p style={{ color: '#68716b', fontSize: 13 }}>Signed in as <b>{user.email}</b></p>
            <form onSubmit={saveProfile}>
              <label style={labelStyle}>Full name{input(name, e => setName(e.target.value), 'Full name', { autoComplete: 'name', required: true })}</label>
              <label style={labelStyle}>Mobile number{input(phone, e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10)), '10-digit mobile number', { type: 'tel', inputMode: 'numeric', maxLength: 10, pattern: '[6-9][0-9]{9}', required: true })}</label>
              <h2 style={{ margin: '18px 0 15px', fontSize: 17 }}>Default delivery address</h2>
              <label style={labelStyle}>House / Street / Area{input(address.address, e => setAddress({ ...address, address: e.target.value }), 'Door number, street, area', { required: true })}</label>
              <label style={labelStyle}>City{input(address.city, e => setAddress({ ...address, city: e.target.value }), 'City', { required: true })}</label>
              <label style={labelStyle}>State{input(address.state, e => setAddress({ ...address, state: e.target.value }), 'State', { required: true })}</label>
              <label style={labelStyle}>PIN code{input(address.pincode, e => setAddress({ ...address, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) }), '6-digit PIN code', { inputMode: 'numeric', maxLength: 6, pattern: '[1-9][0-9]{5}', required: true })}</label>
              <button type="submit" disabled={busy} style={submitStyle}>{busy ? 'Saving…' : 'Save profile & address'}</button>
            </form>
            <p style={{ marginTop: 18 }}><Link href="/account/orders" style={{ color: '#087fa0', fontWeight: 700 }}>View order history →</Link></p><p style={{ marginTop: 18 }}><Link href="/checkout" style={{ color: '#087fa0', fontWeight: 700 }}>Continue to checkout →</Link></p><p style={{ marginTop: 12 }}><Link href="/account/returns" style={{ color: '#087fa0', fontWeight: 700 }}>Request a return →</Link></p>
            <button type="button" onClick={logout} style={{ ...submitStyle, marginTop: 10, background: '#fff', borderColor: '#deded9' }}>Sign out</button>
          </>
        ) : (
          <>
            <p style={{ margin: '0 0 10px', color: '#08a4cf', fontSize: 10, fontWeight: 800, letterSpacing: '0.16em', textTransform: 'uppercase' }}>LOOPER LEAP · Customer access</p>
            <h1 style={{ margin: '0 0 10px', color: '#202522', fontSize: 29, fontWeight: 600 }}>
              {mode === 'signup' ? 'Create your account' : mode === 'login' ? 'Welcome back' : 'Reset your password'}
            </h1>
            <p style={{ margin: '0 0 27px', color: '#737a75', fontSize: 13, lineHeight: 1.7 }}>
              {mode === 'signup' ? 'Register for a simple and secure LOOPER LEAP shopping experience.' :
                mode === 'login' ? 'Sign in with your registered email and account password.' :
                'We will send a one-time reset code to your registered email address.'}
            </p>

            {mode !== 'forgot' && (
              <div style={{ display: 'flex', gap: 8, marginBottom: 25 }}>
                <button type="button" onClick={() => { setMode('signup'); setMessage(''); setPassword(''); setConfirmPassword(''); }} style={tabStyle(mode === 'signup')}>Create account</button>
                <button type="button" onClick={() => { setMode('login'); setMessage(''); setPassword(''); setConfirmPassword(''); }} style={tabStyle(mode === 'login')}>Login</button>
              </div>
            )}

            {mode !== 'forgot' && (
              <>
                <button
                  type="button"
                  onClick={signInWithGoogle}
                  disabled={busy}
                  style={{
                    width: '100%', minHeight: 48, display: 'flex', alignItems: 'center',
                    justifyContent: 'center', gap: 12, padding: '12px 16px',
                    border: '1px solid #d9ddd9', borderRadius: 3, background: '#fff',
                    color: '#202522', fontSize: 13, fontWeight: 700, cursor: 'pointer',
                    opacity: busy ? 0.65 : 1,
                  }}
                >
                  <span aria-hidden="true" style={{ fontSize: 19, fontWeight: 800, color: '#4285F4' }}>G</span>
                  Continue with Google
                </button>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '20px 0', color: '#929892', fontSize: 10, letterSpacing: '0.1em' }}>
                  <span style={{ height: 1, flex: 1, background: '#e7e7e1' }} />
                  OR CONTINUE WITH EMAIL
                  <span style={{ height: 1, flex: 1, background: '#e7e7e1' }} />
                </div>
              </>
            )}

            {mode === 'forgot' ? (
              resetStep === 'email' ? (
                <form onSubmit={sendRecoveryOtp}>
                  <label style={labelStyle}>Registered email address{input(email, e => setEmail(e.target.value), 'you@example.com', { type: 'email', autoComplete: 'email', required: true })}</label>
                  <button type="submit" disabled={busy} style={submitStyle}>{busy ? 'Sending code…' : 'Send reset code'}</button>
                </form>
              ) : (
                <form onSubmit={verifyOtpAndReset}>
                  <label style={labelStyle}>Email verification code{input(otp, e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 8)), 'Enter the code from your email', { inputMode: 'numeric', autoComplete: 'one-time-code', required: true })}</label>
                  <label style={labelStyle}>New password{input(password, e => setPassword(e.target.value), 'Create a new password', { type: 'password', minLength: 8, autoComplete: 'new-password', required: true })}</label>
                  <label style={labelStyle}>Confirm new password{input(confirmPassword, e => setConfirmPassword(e.target.value), 'Re-enter your new password', { type: 'password', minLength: 8, autoComplete: 'new-password', required: true })}</label>
                  <button type="submit" disabled={busy} style={submitStyle}>{busy ? 'Verifying…' : 'Verify code & reset password'}</button>
                  <button type="button" onClick={() => { setResetStep('email'); setOtp(''); setMessage(''); }} style={{ ...submitStyle, marginTop: 10, background: '#fff', borderColor: '#deded9' }}>Send a new code</button>
                </form>
              )
            ) : (
              <form onSubmit={submit}>
                {mode === 'signup' && (
                  <>
                    <label style={labelStyle}>Full name{input(name, e => setName(e.target.value), 'Enter your full name', { autoComplete: 'name', required: true })}</label>
                    <label style={labelStyle}>Mobile number{input(phone, e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10)), '10-digit mobile number', { type: 'tel', inputMode: 'numeric', maxLength: 10, pattern: '[6-9][0-9]{9}', required: true })}</label>
                  </>
                )}
                <label style={labelStyle}>Email address{input(email, e => setEmail(e.target.value), 'you@example.com', { type: 'email', autoComplete: 'email', required: true })}</label>
                <label style={labelStyle}>{mode === 'signup' ? 'Create password' : 'Password'}{input(password, e => setPassword(e.target.value), mode === 'signup' ? 'Create a new password' : 'Enter your account password', { type: 'password', minLength: 8, autoComplete: mode === 'signup' ? 'new-password' : 'current-password', required: true })}</label>
                {mode === 'signup' && (
                  <>
                    <label style={labelStyle}>Confirm password{input(confirmPassword, e => setConfirmPassword(e.target.value), 'Re-enter your new password', { type: 'password', minLength: 8, autoComplete: 'new-password', required: true })}</label>
                    <p style={{ margin: '-7px 0 20px', color: '#858b86', fontSize: 11, lineHeight: 1.6 }}>Create your own LOOPER LEAP password. It is not your email password.</p>
                  </>
                )}
                <button type="submit" disabled={busy} style={submitStyle}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create my account' : 'Sign in'}</button>
                {mode === 'login' && <button type="button" onClick={() => { setMode('forgot'); setResetStep('email'); setMessage(''); }} style={{ display: 'block', margin: '17px auto 0', border: 0, background: 'transparent', color: '#087fa0', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>Forgot password?</button>}
              </form>
            )}
            {mode === 'forgot' && <button type="button" onClick={() => { setMode('login'); setResetStep('email'); setMessage(''); }} style={{ display: 'block', margin: '17px auto 0', border: 0, background: 'transparent', color: '#087fa0', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>Back to login</button>}
          </>
        )}
        {message && <p role="status" style={{ margin: '20px 0 0', padding: '12px 14px', border: '1px solid #dcebe7', background: '#f5faf8', color: '#315d50', fontSize: 12, lineHeight: 1.6 }}>{message}</p>}
      </section>
      <p style={{ margin: '22px auto 0', maxWidth: 480, color: '#929892', textAlign: 'center', fontSize: 10, letterSpacing: '0.05em' }}>SECURE CUSTOMER ACCOUNT · LOOPER LEAP</p>
    </main>
  );
}
