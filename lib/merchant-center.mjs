const text = (value, max = 5000) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const money = value => Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value).toFixed(2) : null;
const imageUrl = value => {
  try { const url = new URL(value); return ['https:'].includes(url.protocol) ? url.toString() : null; }
  catch { return null; }
};
export function escapeXml(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
}
export function buildMerchantItems(products, { siteUrl, shippingService, shippingPrice } = {}) {
  if (!/^https:\/\//i.test(text(siteUrl))) return { error: 'A verified HTTPS site URL is required.' };
  if (!text(shippingService, 100) || !/^\d+(?:\.\d{1,2})? INR$/.test(text(shippingPrice, 32))) return { error: 'Configure the India shipping service and INR shipping price before publishing the feed.' };
  if (!Array.isArray(products)) return { error: 'Product source is unavailable.' };
  const items = [], skipped = [];
  for (const product of products) {
    const id = text(product?.id, 128), title = text(product?.name, 150), description = text(product?.description, 5000);
    const slug = text(product?.slug, 180), image = imageUrl(product?.image_url);
    const price = money(product?.sale_price) || money(product?.mrp);
    if (!id || !title || !description || !slug || !image || !price) { skipped.push({id:id||null,reason:'missing_required_product_data'}); continue; }
    const sizes = Array.isArray(product.sizes) ? product.sizes.map(v=>text(v,40)).filter(Boolean) : [];
    const availability = product.size_availability && typeof product.size_availability === 'object' ? product.size_availability : null;
    if (!availability || !sizes.length) { skipped.push({id,reason:'verified_size_availability_missing'}); continue; }
    for (const size of sizes) {
      if (typeof availability[size] !== 'boolean') { skipped.push({id,reason:'incomplete_size_availability'}); continue; }
      const itemId = id + '-' + size.toLowerCase().replace(/[^a-z0-9]+/g,'-');
      items.push({ id:itemId, groupId:id, title, description, link:new URL('/product/'+encodeURIComponent(slug),siteUrl).toString(), image, price:price+' INR', availability:availability[size]?'in_stock':'out_of_stock', size, brand:'LOOPER LEAP', shippingService:text(shippingService,100), shippingPrice:text(shippingPrice,32) });
    }
  }
  return { items, skipped };
}
export function renderMerchantRss(items) {
  const rows = items.map(item => '<item>'+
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
    '<g:shipping><g:country>IN</g:country><g:service>'+escapeXml(item.shippingService)+'</g:service><g:price>'+escapeXml(item.shippingPrice)+'</g:price></g:shipping>'+
    '</item>').join('');
  return '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>LOOPER LEAP India</title><link>'+escapeXml(items[0]?.link?.split('/product/')[0]||'')+'</link><description>LOOPER LEAP India product feed</description>'+rows+'</channel></rss>';
}
