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
