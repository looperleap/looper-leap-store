import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { isAdminRequest } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });
  try {
    const [subscribers, events, redemptions, coupons] = await Promise.all([
      supabaseAdmin.from('newsletter_subscribers').select('id,status', { count: 'exact' }),
      supabaseAdmin.from('marketing_events').select('event_type,created_at,email,coupon_id,order_id,metadata').order('created_at', { ascending: false }).limit(200),
      supabaseAdmin.from('coupon_redemptions').select('id,discount_amount,created_at', { count: 'exact' }),
      supabaseAdmin.from('coupons').select('id,code,usage_count,active').order('usage_count', { ascending: false }).limit(50)
    ]);
    if (subscribers.error || events.error || redemptions.error || coupons.error) {
      return NextResponse.json({ error: 'Marketing analytics are not ready. Apply the reviewed Stage 12 migration.' }, { status: 503 });
    }
    const activeSubscribers = (subscribers.data || []).filter(row => row.status === 'subscribed').length;
    return NextResponse.json({
      summary: { subscriber_records: subscribers.count || 0, active_subscribers: activeSubscribers, coupon_redemptions: redemptions.count || 0 },
      coupons: coupons.data || [], events: events.data || []
    });
  } catch {
    return NextResponse.json({ error: 'Could not load marketing analytics.' }, { status: 500 });
  }
}
