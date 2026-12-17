import { supabaseAdmin } from './supabase';

const allowedDepartments = ['Baby', 'Boys', 'Girls', 'Maternity'];

const demo = [
  { id: 'demo1', name: 'SOFT COTTON BABY SET', slug: 'soft-cotton-baby-set', category: 'Baby', material: 'Cotton', description: 'Soft cotton everyday set for little ones.', mrp: 799, sale_price: 599, stock_qty: 20, sizes: ['0-3M', '3-6M', '6-9M'], is_featured: true },
];

// Public storefront data exposes availability only, never inventory quantities.
function toStorefrontProduct(product) {
  const stockBySize = product.stock_by_size && typeof product.stock_by_size === 'object'
    ? product.stock_by_size
    : null;
  const sizeAvailability = stockBySize
    ? Object.fromEntries((Array.isArray(product.sizes) ? product.sizes : []).map(size => [size, Number(stockBySize[size] || 0) > 0]))
    : null;

  const publicProduct = { ...product };
  delete publicProduct.stock_qty;
  delete publicProduct.stock_by_size;
  delete publicProduct.country_pricing;
  return {
    ...publicProduct,
    in_stock: stockBySize
      ? Object.values(sizeAvailability || {}).some(Boolean)
      : Number(stock_qty || 0) > 0,
    size_availability: sizeAvailability
  };
}

export async function getProducts() {
  if (supabaseAdmin) {
    const { data, error } = await supabaseAdmin
      .from('products')
      .select('*')
      .eq('is_active', true)
      .in('category', allowedDepartments)
      .order('created_at', { ascending: false });

    if (!error && data) return data.map(toStorefrontProduct);
  }

  return demo.filter((product) => allowedDepartments.includes(product.category)).map(toStorefrontProduct);
}

export async function getProduct(slug) {
  return (await getProducts()).find((product) => product.slug === slug) || null;
}
