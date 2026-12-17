import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
export const dynamic = 'force-dynamic';
export async function POST(request) {
 if (!supabaseAdmin) return NextResponse.json({ error: 'Marketing service is not configured.' }, { status: 503 });
 try {
  const body = await request.json();
  const email = String(body.email || '').trim().toLowerCase();
  if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
  if (body.consent !== true) return NextResponse.json({ error: 'Please provide consent to receive LOOPER LEAP updates.' }, { status: 400 });
  const { error } = await supabaseAdmin.from('newsletter_subscribers').upsert({ email, is_subscribed: true, consented_at: new Date().toISOString(), consent_source: 'storefront', unsubscribed_at: null, updated_at: new Date().toISOString() }, { onConflict: 'email' });
  if (error) throw error;
  return NextResponse.json({ success: true, message: 'You are subscribed to LOOPER LEAP updates.' });
 } catch (error) { return NextResponse.json({ error: error.message || 'Subscription could not be saved.' }, { status: 500 }); }
}
