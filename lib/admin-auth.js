import { supabaseAdmin } from '@/lib/supabase';

// Admin access is granted only to authenticated Supabase users whose email is
// explicitly listed in ADMIN_EMAILS. Never trust client-side role metadata.
export async function verifyAdminRequest({ authorization, allowedEmails, getUser }) {
  if (typeof authorization !== 'string' || !authorization.startsWith('Bearer ')) return false;
  const token = authorization.slice(7).trim();
  if (!token || typeof getUser !== 'function') return false;

  const allowlist = String(allowedEmails || '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  if (!allowlist.length) return false;

  try {
    const { data, error } = await getUser(token);
    const user = data?.user;
    if (error || !user?.email || !user.email_confirmed_at) return false;
    return allowlist.includes(user.email.toLowerCase());
  } catch {
    return false;
  }
}

export async function isAdminRequest(request) {
  if (!supabaseAdmin) return false;
  return verifyAdminRequest({
    authorization: request.headers.get('authorization') || '',
    allowedEmails: process.env.ADMIN_EMAILS || '',
    getUser: (token) => supabaseAdmin.auth.getUser(token)
  });
}
