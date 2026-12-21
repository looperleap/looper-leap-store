const text = (value, max = 5000) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const money = value => {
  const amount = typeof value === 'number' || (typeof value === 'string' && /^[0-9]+(?:[.][0-9]{1,2})?$/.test(value.trim())) ? Number(value) : NaN;
  return Number.isFinite(amount) && amount > 0 ? amount.toFixed(2) : null;
};
const imageUrl = value => {
  try { const url = new URL(value); return url.protocol === 'https:' ? url.toString() : null; }
  catch { return null; }
};
const validXmlText = value => Array.from(String(value ?? '')).filter(ch => {
  const cp = ch.codePointAt(0);
  return cp === 0x9 || cp === 0xa || cp === 0xd || (cp >= 0x20 && cp <= 0xd7ff) || (cp >= 0xe000 && cp <= 0xfffd) || (cp >= 0x10000 && cp <= 0x10ffff);
}).join('');
export function escapeXml(value) {
  return validXmlText(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
}
const GENDERS = new Set(['male','female','unisex']);
const AGE_GROUPS = new Set(['newborn','infant','toddler','kids','adult']);
const cleanAttribute = (v, max=100) => Array.from(text(v,max), ch => [9,10,13].includes(ch.codePointAt(0)) ? ' ' : ch).join('').trim();
export function validateMerchantApparel(product) {
  const color=cleanAttribute(product?.color,100).toLowerCase();
  const gender=cleanAttribute(product?.gender,20).toLowerCase();
  const ageGroup=cleanAttribute(product?.age_group,20).toLowerCase();
  const productType=cleanAttribute(product?.product_type,250);
  const groupId=cleanAttribute(product?.item_group_id,128) || text(product?.id,128);
  const size=Array.isArray(product?.sizes) ? [...new Set(product.sizes.map(v=>cleanAttribute(v,40)).filter(Boolean))] : [];
  const errors=[];
  if(!color) errors.push('missing_color');
  if(!GENDERS.has(gender)) errors.push('invalid_or_missing_gender');
  if(!AGE_GROUPS.has(ageGroup)) errors.push('invalid_or_missing_age_group');
  if(!productType) errors.push('missing_product_type');
  if(!size.length) errors.push('missing_size');
  return {valid:errors.length===0,errors,color,gender,ageGroup,productType,groupId,size};
}
export function buildMerchantItems(products, { siteUrl, shippingService, shippingPrice } = {}) {
  let base;
  try { base = new URL(siteUrl); } catch { return { error: 'A verified HTTPS site URL is required.' }; }
  if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash) return { error: 'A verified HTTPS site URL is required.' };
  if (!text(shippingService, 100) || !/^[0-9]+(?:[.][0-9]{1,2})? INR$/.test(text(shippingPrice, 32))) return { error: 'Configure the India shipping service and INR shipping price before publishing the feed.' };
  if (!Array.isArray(products)) return { error: 'Product source is unavailable.' };
  const items = [], skipped = [], seen = new Set();
  for (const product of products) {
    const id=text(product?.id,128), title=text(product?.name,150), description=text(product?.description,5000);
    const slug=text(product?.slug,180), image=imageUrl(product?.image_url);
    const price=money(product?.sale_price)||money(product?.mrp);
    const apparel=validateMerchantApparel(product);
    if(!id||!title||!description||!slug||!image||!price||Array.from(id).some(ch => ch.codePointAt(0) < 32)) { skipped.push({id:id||null,reason:'missing_or_invalid_required_product_data'}); continue; }
    if(!apparel.valid) { skipped.push({id,reason:apparel.errors.join(',')}); continue; }
    const availability=product.size_availability&&typeof product.size_availability==='object'&&!Array.isArray(product.size_availability)?product.size_availability:null;
    if(!availability) { skipped.push({id,reason:'verified_size_availability_missing'}); continue; }
    const link=new URL('/product/'+encodeURIComponent(slug),base).toString();
    for(const size of apparel.size) {
      if(typeof availability[size]!=='boolean') { skipped.push({id,reason:'incomplete_size_availability'}); continue; }
      const itemId=id+'-'+size.toLowerCase().replace(/[^a-z0-9]+/g,'-');
      if(seen.has(itemId)) { skipped.push({id,reason:'duplicate_variant_id'}); continue; }
      seen.add(itemId);
      items.push({id:itemId,groupId:apparel.groupId,title,description,link,image,price:price+' INR',availability:availability[size]?'in_stock':'out_of_stock',size,color:apparel.color,gender:apparel.gender,ageGroup:apparel.ageGroup,productType:apparel.productType,googleCategory:cleanAttribute(product.google_product_category,250),brand:'LOOPER LEAP',shippingService:text(shippingService,100),shippingPrice:text(shippingPrice,32)});
    }
  }
  return {items,skipped};
}
export function renderMerchantRss(items, siteUrl) {
  const link=new URL(siteUrl).origin;
  const rows=items.map(item=>'<item>'+
    '<g:id>'+escapeXml(item.id)+'</g:id>'+
    '<g:item_group_id>'+escapeXml(item.groupId)+'</g:item_group_id>'+
    '<g:title>'+escapeXml(item.title)+'</g:title>'+
    '<g:description>'+escapeXml(item.description)+'</g:description>'+
    '<g:link>'+escapeXml(item.link)+'</g:link>'+
    '<g:image_link>'+escapeXml(item.image)+'</g:image_link>'+
    '<g:brand>LOOPER LEAP</g:brand>'+
    '<g:condition>new</g:condition>'+
    '<g:availability>'+item.availability+'</g:availability>'+
    '<g:price>'+item.price+'</g:price>'+
    '<g:size>'+escapeXml(item.size)+'</g:size>'+
    '<g:color>'+escapeXml(item.color)+'</g:color>'+
    '<g:gender>'+escapeXml(item.gender)+'</g:gender>'+
    '<g:age_group>'+escapeXml(item.ageGroup)+'</g:age_group>'+
    '<g:product_type>'+escapeXml(item.productType)+'</g:product_type>'+
    (item.googleCategory?'<g:google_product_category>'+escapeXml(item.googleCategory)+'</g:google_product_category>':'')+
    '<g:shipping><g:country>IN</g:country><g:service>'+escapeXml(item.shippingService)+'</g:service><g:price>'+escapeXml(item.shippingPrice)+'</g:price></g:shipping>'+
    '</item>').join('');
  return '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>LOOPER LEAP India</title><link>'+escapeXml(link)+'</link><description>LOOPER LEAP India product feed</description>'+rows+'</channel></rss>';
}
