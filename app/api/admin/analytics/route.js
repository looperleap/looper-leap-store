import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { isAdminRequest } from '@/lib/admin-auth';
export const dynamic='force-dynamic';
const dateKey=d=>d.toISOString().slice(0,10);
export async function GET(request){
 if(!(await isAdminRequest(request)))return NextResponse.json({error:'Unauthorized access'},{status:401});
 if(!supabaseAdmin)return NextResponse.json({error:'Analytics service is not configured.'},{status:503});
 try{
  const now=new Date();const from=new Date(now);from.setDate(from.getDate()-29);from.setHours(0,0,0,0);
  const [o,p,u,c,s]=await Promise.all([
   supabaseAdmin.from('orders').select('id,total_amount,status,payment_method,payment_status,created_at').gte('created_at',from.toISOString()).order('created_at',{ascending:true}).limit(10000),
   supabaseAdmin.from('products').select('id,category,stock_qty,is_active').limit(5000),
   supabaseAdmin.auth.admin.listUsers({page:1,perPage:1000}),
   supabaseAdmin.from('marketing_campaigns').select('id,is_active,usage_count,usage_limit').limit(1000),
   supabaseAdmin.from('newsletter_subscribers').select('id,is_subscribed').limit(5000)
  ]);
  const error=o.error||p.error||u.error||c.error||s.error;if(error)return NextResponse.json({error:'Could not load analytics. Check Project 8 and order migrations.'},{status:503});
  const orders=o.data||[],products=p.data||[],customers=u.data?.users||[],campaigns=c.data||[],subs=s.data||[];
  const valid=orders.filter(x=>x.status!=='Cancelled');const revenue=valid.reduce((n,x)=>n+Number(x.total_amount||0),0);
  const daily=new Map();for(let i=0;i<30;i++){const d=new Date(from);d.setDate(d.getDate()+i);daily.set(dateKey(d),{date:dateKey(d),orders:0,revenue:0});}
  const statuses={},categories={};for(const x of orders){const k=x.status||'Placed';statuses[k]=(statuses[k]||0)+1;const row=daily.get(dateKey(new Date(x.created_at)));if(row){row.orders++;if(x.status!=='Cancelled')row.revenue+=Number(x.total_amount||0);}}
  for(const x of products){const k=x.category||'Uncategorised';categories[k]=(categories[k]||0)+1;}
  return NextResponse.json({period:{from:from.toISOString(),to:now.toISOString(),days:30},summary:{orders:orders.length,activeOrders:valid.length,cancelledOrders:orders.length-valid.length,revenue:Number(revenue.toFixed(2)),averageOrderValue:valid.length?Number((revenue/valid.length).toFixed(2)):0,customers:customers.length,products:products.length,activeProducts:products.filter(x=>x.is_active!==false).length,lowStockProducts:products.filter(x=>Number(x.stock_qty||0)<=5).length,activeCampaigns:campaigns.filter(x=>x.is_active).length,newsletterSubscribers:subs.filter(x=>x.is_subscribed).length},daily:[...daily.values()],statusCounts:statuses,byCategory:categories,paymentCounts:{COD:orders.filter(x=>(x.payment_method||'COD')==='COD').length,ONLINE:orders.filter(x=>x.payment_method==='ONLINE').length,paidOnline:orders.filter(x=>x.payment_method==='ONLINE'&&x.payment_status==='Paid').length}},{headers:{'Cache-Control':'no-store, max-age=0'}});
 }catch{return NextResponse.json({error:'Analytics could not be generated.'},{status:500});}
}
