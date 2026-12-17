import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { isAdminRequest } from '@/lib/admin-auth';
export const dynamic = 'force-dynamic';
export async function GET(request) {
 if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
 if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 });
 const [c, s] = await Promise.all([supabaseAdmin.from('marketing_campaigns').select('*').order('created_at',{ascending:false}),supabaseAdmin.from('newsletter_subscribers').select('id,email,is_subscribed,consented_at,unsubscribed_at,consent_source').order('created_at',{ascending:false}).limit(1000)]);
 if (c.error || s.error) return NextResponse.json({ error: c.error?.message || s.error?.message }, { status: 500 });
 return NextResponse.json({ campaigns:c.data||[], subscribers:s.data||[] });
}
export async function POST(request) {
 if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
 if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 });
 try {
  const b=await request.json(); const name=String(b.name||'').trim(); const coupon_code=String(b.coupon_code||'').trim().toUpperCase(); const discount_type=String(b.discount_type||'PERCENT').toUpperCase(); const discount_value=Number(b.discount_value); const minimum_order=Number(b.minimum_order||0); const maximum_discount=b.maximum_discount===''||b.maximum_discount==null?null:Number(b.maximum_discount); const usage_limit=b.usage_limit===''||b.usage_limit==null?null:Number(b.usage_limit); const market_codes=Array.isArray(b.market_codes)?[...new Set(b.market_codes.map(x=>String(x).toUpperCase()))]:['IN'];
  if (!name||name.length>100||!/^[A-Z0-9_-]{3,32}$/.test(coupon_code)||!['PERCENT','FIXED'].includes(discount_type)||!Number.isFinite(discount_value)||discount_value<=0||(discount_type==='PERCENT'&&discount_value>100)||!Number.isFinite(minimum_order)||minimum_order<0||(maximum_discount!==null&&(!Number.isFinite(maximum_discount)||maximum_discount<0))||(usage_limit!==null&&(!Number.isInteger(usage_limit)||usage_limit<1))||!market_codes.length||market_codes.some(x=>!['IN','AE','SA'].includes(x))) return NextResponse.json({error:'Check campaign name, coupon, discount, limits and market selection.'},{status:400});
  const starts_at=b.starts_at?new Date(b.starts_at).toISOString():null; const ends_at=b.ends_at?new Date(b.ends_at).toISOString():null;
  if(starts_at&&ends_at&&new Date(ends_at)<=new Date(starts_at)) return NextResponse.json({error:'End date must be after start date.'},{status:400});
  const {data,error}=await supabaseAdmin.from('marketing_campaigns').insert({name,coupon_code,discount_type,discount_value,minimum_order,maximum_discount,usage_limit,starts_at,ends_at,market_codes,is_active:b.is_active!==false}).select().single();
  if(error) return NextResponse.json({error:error.code==='23505'?'This coupon code already exists.':error.message},{status:400});
  return NextResponse.json({success:true,campaign:data},{status:201});
 } catch(error){return NextResponse.json({error:error.message||'Campaign could not be saved.'},{status:400});}
}
export async function PATCH(request) {
 if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
 if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 });
 try { const b=await request.json(); if(!/^[0-9a-f-]{36}$/i.test(String(b.id||''))||typeof b.is_active!=='boolean') return NextResponse.json({error:'Campaign ID and active status are required.'},{status:400}); const {data,error}=await supabaseAdmin.from('marketing_campaigns').update({is_active:b.is_active,updated_at:new Date().toISOString()}).eq('id',b.id).select().single(); if(error) throw error; return NextResponse.json({success:true,campaign:data}); } catch(error){return NextResponse.json({error:error.message||'Campaign update failed.'},{status:500});}
}
