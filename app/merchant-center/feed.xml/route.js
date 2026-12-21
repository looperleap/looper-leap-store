import { createClient } from '@supabase/supabase-js';
import { buildMerchantItems, renderMerchantRss } from '@/lib/merchant-center.mjs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;
export async function GET() {
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL, key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const siteUrl=process.env.NEXT_PUBLIC_SITE_URL;
  const shippingService=process.env.MERCHANT_CENTER_IN_SHIPPING_SERVICE;
  const shippingPrice=process.env.MERCHANT_CENTER_IN_SHIPPING_PRICE;
  if (!url || !key) return new Response('Product feed source is not configured.',{status:503});
  const supabase=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const products=[], pageSize=48;
  try {
    for(let page=0;page<2084;page++){
      const from=page*pageSize;
      const {data,error}=await supabase.from('storefront_products')
        .select('id,name,slug,category,description,mrp,sale_price,sizes,image_url,is_active,color,gender,age_group,item_group_id,product_type,google_product_category')
        .eq('is_active',true).in('category',['Baby','Kids','Boys','Girls','Maternity'])
        .order('id',{ascending:true}).range(from,from+pageSize-1);
      if(error) throw error;
      const rows=Array.isArray(data)?data:[];
      if(!rows.length) break;
      const {data:availability,error:availabilityError}=await supabase.rpc('get_storefront_product_availability',{p_product_ids:rows.map(p=>p.id)});
      if(availabilityError) return new Response('Verified product availability is unavailable. Feed withheld.',{status:503,headers:{'Cache-Control':'no-store'}});
      const byId=new Map((availability||[]).map(row=>[row.product_id,row]));
      products.push(...rows.map(p=>({...p,size_availability:byId.get(p.id)?.size_availability||null})));
      if(rows.length<pageSize) break;
    }
    const result=buildMerchantItems(products,{siteUrl,shippingService,shippingPrice});
    if(result.error) return new Response(result.error,{status:503,headers:{'Cache-Control':'no-store'}});
    if (!result.items.length) return new Response('No products with complete verified feed data are available.',{status:503,headers:{'Cache-Control':'no-store'}});
    const xml=renderMerchantRss(result.items,siteUrl);
    return new Response(xml,{status:200,headers:{'Content-Type':'application/rss+xml; charset=utf-8','Cache-Control':'public, s-maxage=900, stale-while-revalidate=3600','X-Feed-Product-Count':String(result.items.length),'X-Feed-Skipped-Count':String(result.skipped.length)}});
  } catch(error) {
    console.error('Merchant Center feed failed:',{code:error?.code||null});
    return new Response('Merchant Center feed temporarily unavailable.',{status:503,headers:{'Cache-Control':'no-store'}});
  }
}
