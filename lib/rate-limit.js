import { createHash } from 'node:crypto';
import { supabaseAdmin } from '@/lib/supabase';

export async function enforceRateLimit(request, bucket, limit = 20, windowSeconds = 60) {
  if (!supabaseAdmin) {
    return { allowed: false, unavailable: true, retryAfter: windowSeconds };
  }

  // On Vercel, x-real-ip is supplied by the platform. Do not prefer the
  // left-most x-forwarded-for value because clients may be able to spoof it.
  const ip = request.headers.get('x-real-ip')?.trim()
    || request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim()
    || 'unknown';
  const agent = request.headers.get('user-agent') || '';
  const subject = createHash('sha256').update(ip + '|' + agent).digest('hex');

  const { data, error } = await supabaseAdmin.rpc('consume_api_rate_limit', {
    p_bucket: String(bucket).slice(0, 80),
    p_subject: subject,
    p_limit: limit,
    p_window_seconds: windowSeconds
  });

  if (error || !data) {
    return { allowed: false, unavailable: true, retryAfter: windowSeconds };
  }

  return {
    allowed: data.allowed === true,
    retryAfter: Number(data.retry_after || windowSeconds)
  };
}
