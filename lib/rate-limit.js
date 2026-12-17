import { createHash } from 'node:crypto';
import { supabaseAdmin } from '@/lib/supabase';
export async function enforceRateLimit(request, bucket, limit = 20, windowSeconds = 60) {
 if (!supabaseAdmin) return { allowed:false, unavailable:true, retryAfter:windowSeconds };
 const forwarded=request.headers.get('x-forwarded-for')||'';
 const ip=forwarded.split(',')[0].trim()||request.headers.get('x-real-ip')||'unknown';
 const agent=request.headers.get('user-agent')||'';
 const subject=createHash('sha256').update(ip+'|'+agent).digest('hex');
 const {data,error}=await supabaseAdmin.rpc('consume_api_rate_limit',{p_bucket:String(bucket).slice(0,80),p_subject:subject,p_limit:limit,p_window_seconds:windowSeconds});
 if(error||!data)return {allowed:false,unavailable:true,retryAfter:windowSeconds};
 return {allowed:data.allowed===true,retryAfter:Number(data.retry_after||windowSeconds)};
}
