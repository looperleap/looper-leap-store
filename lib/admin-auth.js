import { supabaseAdmin } from '@/lib/supabase';

// Admin access is granted only to authenticated Supabase users whose email is
// explicitly listed in ADMIN_EMAILS. Never trust client-side role metadata.
export async function isAdminRequest(request) {
  if (!supabaseAdmin) return false;
  const authorization = request.headers.get('authorization') || '';
  if (!authorization.startsWith('Bearer ')) return false;
  const token = authorization.slice(7).trim();
  if (!token) return false;

  const allowedEmails = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  if (!allowedEmails.length) return false;

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data?.user?.email || !data.user.email_confirmed_at) return false;
  return allowedEmails.includes(data.user.email.toLowerCase());
}
