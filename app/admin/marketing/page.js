"use client";
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

const input={width:'100%',padding:11,border:'1px solid #d7dee8',borderRadius:8,marginTop:5,boxSizing:'border-box'};
export default function MarketingAdmin(){
 const [token,setToken]=useState(''); const [campaigns,setCampaigns]=useState([]); const [subscribers,setSubscribers]=useState([]); const [message,setMessage]=useState(''); const [busy,setBusy]=useState(false);
 const [form,setForm]=useState({name:'',coupon_code:'',discount_type:'PERCENT',discount_value:'10',minimum_order:'0',maximum_discount:'',usage_limit:'',starts_at:'',ends_at:'',market_codes:['IN'],is_active:true});
 async function load(t){const r=await fetch('/api/admin/marketing',{headers:{Authorization:'Bearer '+t},cache:'no-store'});const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not load marketing data');setCampaigns(d.campaigns||[]);setSubscribers(d.subscribers||[]);}
 useEffect(()=>{let live=true;getSupabaseBrowserClient().auth.getSession().then(async({data})=>{if(!live||!data.session)return;const t=data.session.access_token;setToken(t);try{await load(t);}catch(e){setMessage(e.message);}});return()=>{live=false;};},[]);
 function change(k,v){setForm(p=>({...p,[k]:v}));}
 async function create(e){e.preventDefault();setBusy(true);setMessage('');try{const r=await fetch('/api/admin/marketing',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(form)});const d=await r.json();if(!r.ok)throw new Error(d.error||'Save failed');setMessage('Campaign created.');setForm(p=>({...p,name:'',coupon_code:''}));await load(token);}catch(e){setMessage(e.message);}finally{setBusy(false);}}
 async function toggle(c){setBusy(true);try{const r=await fetch('/api/admin/marketing',{method:'PATCH',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({id:c.id,is_active:!c.is_active})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Update failed');await load(token);}catch(e){setMessage(e.message);}finally{setBusy(false);}}
 const markets=['IN','AE','SA'];
 return <main style={{maxWidth:1100,margin:'0 auto',padding:24,color:'#172033'}}><Link href="/admin">← Back to Admin</Link><h1>Marketing & Retention</h1><p>Create market-specific coupon campaigns and review newsletter consent records.</p>{message&&<p role="status">{message}</p>}
 <section style={{background:'#fff',border:'1px solid #e4e8ef',borderRadius:14,padding:20,margin:'20px 0'}}><h2>Create campaign</h2><form onSubmit={create} style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(190px,1fr))',gap:12}}>
 <label>Campaign name<input required maxLength="100" value={form.name} onChange={e=>change('name',e.target.value)} style={input}/></label>
 <label>Coupon code<input required maxLength="32" value={form.coupon_code} onChange={e=>change('coupon_code',e.target.value.toUpperCase())} style={input}/></label>
 <label>Discount type<select value={form.discount_type} onChange={e=>change('discount_type',e.target.value)} style={input}><option value="PERCENT">Percentage</option><option value="FIXED">Fixed amount</option></select></label>
 <label>Discount value<input required type="number" min="0.01" step="0.01" value={form.discount_value} onChange={e=>change('discount_value',e.target.value)} style={input}/></label>
 <label>Minimum order (INR)<input type="number" min="0" step="0.01" value={form.minimum_order} onChange={e=>change('minimum_order',e.target.value)} style={input}/></label>
 <label>Maximum discount<input type="number" min="0" step="0.01" value={form.maximum_discount} onChange={e=>change('maximum_discount',e.target.value)} style={input}/></label>
 <label>Usage limit<input type="number" min="1" step="1" value={form.usage_limit} onChange={e=>change('usage_limit',e.target.value)} style={input}/></label>
 <label>Starts at<input type="datetime-local" value={form.starts_at} onChange={e=>change('starts_at',e.target.value?new Date(e.target.value).toISOString(): '')} style={input}/></label>
 <label>Ends at<input type="datetime-local" value={form.ends_at} onChange={e=>change('ends_at',e.target.value?new Date(e.target.value).toISOString(): '')} style={input}/></label>
 <fieldset style={{gridColumn:'1/-1',border:'1px solid #ddd',borderRadius:8}}><legend>Markets</legend>{markets.map(m=><label key={m} style={{marginRight:18}}><input type="checkbox" checked={form.market_codes.includes(m)} onChange={e=>change('market_codes',e.target.checked?[...form.market_codes,m]:form.market_codes.filter(x=>x!==m))}/> {m}</label>)}</fieldset>
 <label style={{gridColumn:'1/-1'}}><input type="checkbox" checked={form.is_active} onChange={e=>change('is_active',e.target.checked)}/> Active immediately</label>
 <button disabled={busy} style={{padding:12,border:0,borderRadius:8,background:'#08b8e8',fontWeight:700}}>Save campaign</button></form></section>
 <section style={{margin:'24px 0'}}><h2>Campaigns ({campaigns.length})</h2>{campaigns.map(c=><article key={c.id} style={{padding:14,border:'1px solid #e4e8ef',borderRadius:10,marginBottom:10,display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}><div><strong>{c.name} · {c.coupon_code}</strong><p>{c.discount_type==='PERCENT'?c.discount_value+'%':'₹'+c.discount_value} off · Markets: {(c.market_codes||[]).join(', ')} · Used: {c.usage_count||0}{c.usage_limit===null?'':' / '+c.usage_limit}</p></div><button disabled={busy} onClick={()=>toggle(c)}>{c.is_active?'Deactivate':'Activate'}</button></article>)}</section>
 <section><h2>Newsletter subscribers ({subscribers.length})</h2><p>Consent records only. No email campaign provider is connected yet.</p><div style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse'}}><thead><tr><th align="left">Email</th><th align="left">Status</th><th align="left">Consent date</th><th align="left">Source</th></tr></thead><tbody>{subscribers.map(s=><tr key={s.id}><td style={{padding:8,borderTop:'1px solid #eee'}}>{s.email}</td><td style={{padding:8,borderTop:'1px solid #eee'}}>{s.is_subscribed?'Subscribed':'Unsubscribed'}</td><td style={{padding:8,borderTop:'1px solid #eee'}}>{s.consented_at?new Date(s.consented_at).toLocaleString():''}</td><td style={{padding:8,borderTop:'1px solid #eee'}}>{s.consent_source}</td></tr>)}</tbody></table></div></section>
 </main>;
}
