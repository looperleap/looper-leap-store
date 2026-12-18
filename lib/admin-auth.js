import { verifyAdminRequest } from '@/lib/admin-auth-policy.mjs';
import { supabaseAdmin } from '@/lib/supabase';

// Admin access is granted only to authenticated Supabase users whose email is
// explicitly listed in ADMIN_EMAILS. Never trust client-side role metadata.
export async function isAdminRequest(request) {
  if (!supabaseAdmin) return false;
  return verifyAdminRequest({
    authorization: request.headers.get('authorization') || '',
    allowedEmails: process.env.ADMIN_EMAILS || '',
    getUser: (token) => supabaseAdmin.auth.getUser(token)
  });
}
