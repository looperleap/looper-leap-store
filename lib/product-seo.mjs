export function buildProductStructuredData(product, siteUrl) {
  const url = new URL('/product/' + encodeURIComponent(product.slug), siteUrl).toString();
  const images = Array.isArray(product.image_urls) && product.image_urls.length
    ? product.image_urls
    : product.image_url ? [product.image_url] : [];
  const priceValue = Number(product.is_on_sale && product.sale_price != null ? product.sale_price : product.mrp ?? product.sale_price);
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description || product.name + ' by LOOPER LEAP',
    brand: { '@type': 'Brand', name: 'LOOPER LEAP' },
    category: product.category,
    ...(images.length ? { image: images } : {}),
    ...(Array.isArray(product.sizes) && product.sizes.length ? { size: product.sizes } : {}),
  };

  if (Number.isFinite(priceValue) && priceValue > 0) {
    schema.offers = {
      '@type': 'Offer',
      url,
      priceCurrency: 'INR',
      price: priceValue.toFixed(2),
      itemCondition: 'https://schema.org/NewCondition',
      ...(typeof product.in_stock === 'boolean' ? {
        availability: product.in_stock
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      } : {}),
    };
  }
  return schema;
}