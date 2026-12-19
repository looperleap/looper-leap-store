import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { readJsonBodyLimited } from '@/lib/request-body.mjs';

export const dynamic = 'force-dynamic';

async function getVerifiedUser(request) {
  const authorization = request.headers.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token || !supabaseAdmin) return null;
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user?.email || !data.user.email_confirmed_at) return null;
  return data.user;
}

export async function GET(request) {
  const user = await getVerifiedUser(request);
  if (!user) return NextResponse.json({ error: 'Sign in with a verified email address to manage newsletter preferences.' }, { status: 401 });
  const { data, error } = await supabaseAdmin.from('newsletter_subscribers').select('status,consent_at').eq('email', user.email.trim().toLowerCase()).maybeSingle();
  if (error) return NextResponse.json({ error: 'Newsletter preferences are not available until the Stage 12 migration is applied.' }, { status: 503 });
  return NextResponse.json({ subscribed: data?.status === 'subscribed', status: data?.status || 'not_subscribed' });
}

export async function POST(request) {
  try {
    const user = await getVerifiedUser(request);
    if (!user) return NextResponse.json({ error: 'Sign in with a verified email address to subscribe.' }, { status: 401 });
    const parsedBody = await readJsonBodyLimited(request, 2048);
    if (parsedBody.error) return NextResponse.json({ error: parsedBody.status === 413 ? 'Request body is too large.' : 'Invalid JSON request.' }, { status: parsedBody.status });
    const body = parsedBody.data;
    if (body.consent !== true) return NextResponse.json({ error: 'Please provide explicit marketing consent before subscribing.' }, { status: 400 });
    const email = user.email.trim().toLowerCase();
    const now = new Date().toISOString();
    const { data, error } = await supabaseAdmin.from('newsletter_subscribers')
      .upsert({ email, consent_at: now, source: 'website', status: 'subscribed', unsubscribed_at: null, updated_at: now }, { onConflict: 'email' })
      .select('id,email,status,consent_at')
      .single();
    if (error) return NextResponse.json({ error: 'Newsletter storage is not ready. Apply the reviewed Stage 12 migration.' }, { status: 503 });
    await supabaseAdmin.from('marketing_events').insert({ event_type: 'newsletter_subscribed', email, metadata: { consent: true, source: 'website' } });
    return NextResponse.json({ success: true, subscription: data });
  } catch {
    return NextResponse.json({ error: 'Could not save your newsletter preference.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const user = await getVerifiedUser(request);
    if (!user) return NextResponse.json({ error: 'Sign in with your verified email address to unsubscribe.' }, { status: 401 });
    const email = user.email.trim().toLowerCase();
    const { data, error } = await supabaseAdmin.from('newsletter_subscribers')
      .update({ status: 'unsubscribed', unsubscribed_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq('email', email).eq('status', 'subscribed')
      .select('id,email,status').maybeSingle();
    if (error) return NextResponse.json({ error: 'Could not update your newsletter preference.' }, { status: 503 });
    if (data) await supabaseAdmin.from('marketing_events').insert({ event_type: 'newsletter_unsubscribed', email, metadata: { source: 'website' } });
    return NextResponse.json({ success: true, subscribed: false });
  } catch {
    return NextResponse.json({ error: 'Could not unsubscribe right now.' }, { status: 500 });
  }
}
