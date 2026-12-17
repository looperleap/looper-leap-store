export const INDIA_PUBLIC_PRODUCT_COLUMNS = [
  'id', 'name', 'slug', 'category', 'description',
  'mrp', 'sale_price', 'sizes', 'image_url', 'image_urls', 'is_featured',
  'is_active', 'created_at', 'fabric_details', 'care_instructions',
  'stock_qty', 'stock_by_size'
].join(',');

export function isValidIndianPincode(value) {
  return /^[1-9][0-9]{5}$/.test(String(value ?? '').trim());
}

export function isValidIndianMobile(value) {
  return /^[6-9][0-9]{9}$/.test(String(value ?? '').trim());
}

// Explicitly construct the public product contract. Internal stock quantities
// are converted to availability flags and never returned to the browser.
export function toStorefrontProduct(product) {
  const stockQty = Number(product.stock_qty || 0);
  const sizes = Array.isArray(product.sizes) ? product.sizes : [];
  const stockBySize = product.stock_by_size && typeof product.stock_by_size === 'object'
    ? product.stock_by_size
    : null;
  const sizeAvailability = stockBySize
    ? Object.fromEntries(sizes.map(size => [size, Number(stockBySize[size] || 0) > 0]))
    : null;

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    category: product.category,
    description: product.description,
    material: product.material,
    tags: product.tags,
    mrp: product.mrp,
    sale_price: product.sale_price,
    sizes,
    image_url: product.image_url,
    image_urls: product.image_urls,
    is_featured: product.is_featured,
    is_active: product.is_active,
    created_at: product.created_at,
    fabric_details: product.fabric_details,
    care_instructions: product.care_instructions,
    in_stock: sizeAvailability
      ? Object.values(sizeAvailability).some(Boolean)
      : stockQty > 0,
    size_availability: sizeAvailability
  };
}

// Archive products instead of deleting rows or image objects. Historical order
// line items keep their original product references and snapshots intact.
export function getProductArchiveUpdate() {
  return { is_active: false, is_featured: false };
}
