'use client';
import { useEffect,useState } from 'react';
import Link from 'next/link';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { formatINR } from '@/lib/india-only.mjs';
export default function CustomerInvoicePage({params}) {
  const [invoice,setInvoice]=useState(null),[message,setMessage]=useState('Loading invoice…');
  useEffect(()=>{let active=true;getSupabaseBrowserClient().auth.getSession().then(async({data})=>{if(!data.session){window.location.replace('/account?next=/account/orders');return;}const response=await fetch('/api/account/orders/'+encodeURIComponent(params.id)+'/invoice',{headers:{Authorization:'Bearer '+data.session.access_token},cache:'no-store'});const result=await response.json();if(!response.ok)throw new Error(result.error||'Invoice is unavailable.');if(active){setInvoice(result.invoice);setMessage('');}}).catch(error=>{if(active)setMessage(error.message||'Invoice is unavailable.');});return()=>{active=false;};},[params.id]);
  if(!invoice)return <main style={{maxWidth:700,margin:'40px auto',padding:20}}><p>{message}</p><Link href="/account/orders">← My Orders</Link></main>;
  const data=invoice.invoice_data||{},seller=data.seller||{},buyer=data.buyer||{};
  return <main style={{maxWidth:900,margin:'24px auto',padding:24,background:'#fff',color:'#111',fontFamily:'Arial,sans-serif'}}>
    <div className="no-print" style={{display:'flex',justifyContent:'space-between',marginBottom:20}}><Link href="/account/orders">← My Orders</Link><button onClick={()=>window.print()}>Print / Save PDF</button></div>
    <header style={{borderBottom:'2px solid #111',paddingBottom:16,display:'flex',justifyContent:'space-between',gap:20}}><div><h1 style={{margin:0}}>TAX INVOICE</h1><b>LOOPER LEAP</b><p>{seller.legal_name}<br />{seller.address}<br />GSTIN: {seller.gstin}<br />State Code: {seller.state_code}</p></div><div style={{textAlign:'right'}}><b>{invoice.invoice_number}</b><p>{new Date(data.invoice_date||invoice.created_at).toLocaleDateString('en-IN')}</p><p>Order: {data.order_id}</p></div></header>
    <section style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:20,padding:'18px 0'}}><div><b>Bill To</b><p>{buyer.name}<br />{buyer.address}, {buyer.city}, {buyer.state} - {buyer.pincode}<br />Mobile: {buyer.phone}<br />Email: {buyer.email}</p></div><div><b>Place of Supply</b><p>State Code: {data.place_of_supply}<br />Supply Type: {data.supply_type}</p></div></section>
    <table style={{width:'100%',borderCollapse:'collapse',fontSize:13}}><thead><tr>{['Description','HSN','Qty','GST %','Taxable','CGST','SGST','IGST','Total'].map(x=><th key={x} style={{border:'1px solid #888',padding:7,textAlign:'right'}}>{x}</th>)}</tr></thead><tbody>{(data.lines||[]).map((line,index)=><tr key={line.product_id+'-'+index}><td style={{border:'1px solid #888',padding:7,textAlign:'left'}}>{line.description} · {line.size}</td>{[line.hsn_code,line.quantity,line.gst_rate,formatINR(line.taxable_value),formatINR(line.cgst),formatINR(line.sgst),formatINR(line.igst),formatINR(line.line_total)].map((value,i)=><td key={i} style={{border:'1px solid #888',padding:7,textAlign:'right'}}>{value}</td>)}</tr>)}</tbody></table>
    <section style={{marginTop:18,marginLeft:'auto',maxWidth:330}}><p>Taxable value: <b>{formatINR(data.taxable_amount)}</b></p><p>CGST: <b>{formatINR(data.cgst)}</b></p><p>SGST: <b>{formatINR(data.sgst)}</b></p><p>IGST: <b>{formatINR(data.igst)}</b></p><h2>Invoice Total: {formatINR(data.invoice_total)}</h2></section>
    <p style={{marginTop:40,borderTop:'1px solid #888',paddingTop:12,fontSize:12}}>This is a system-generated tax invoice. Verify seller and tax particulars before relying on it for statutory filing.</p>
    <style jsx global>{'@media print { .no-print { display:none !important; } body { background:white !important; } main { max-width:none !important; margin:0 !important; } }'}</style>
  </main>;
}
