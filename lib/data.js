import { supabaseAdmin } from './supabase';

const allowedDepartments = ['Baby', 'Boys', 'Girls', 'Nightwear', 'Maternity'];

// Public storefront data exposes availability only, never inventory quantities.
function toStorefrontProduct(product) {
  const stockBySize = product.stock_by_size && typeof product.stock_by_size === 'object'
    ? product.stock_by_size
    : null;
  const sizeAvailability = stockBySize
    ? Object.fromEntries((Array.isArray(product.sizes) ? product.sizes : []).map(size => [size, Number(stockBySize[size] || 0) > 0]))
    : null;
  const { stock_qty, stock_by_size, ...publicProduct } = product;
  return {
    ...publicProduct,
    in_stock: stockBySize
      ? Object.values(sizeAvailability || {}).some(Boolean)
      : Number(stock_qty || 0) > 0,
    size_availability: sizeAvailability
  };
}

export async function getProducts() {
  // Never silently substitute demo products in production or when Supabase fails.
  if (!supabaseAdmin) {
    if (process.env.NODE_ENV !== 'production') console.error('Supabase is not configured; storefront catalogue is unavailable.');
    return [];
  }

  const { data, error } = await supabaseAdmin
    .from('products')
    .select('*')
    .eq('is_active', true)
    .in('category', allowedDepartments)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Storefront product query failed:', error.code || 'unknown database error');
    return [];
  }
  return (data || []).map(toStorefrontProduct);
}

export async function getProduct(slug) {
  return (await getProducts()).find((product) => product.slug === slug) || null;
}
