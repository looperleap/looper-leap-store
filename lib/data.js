import { supabaseAdmin } from './supabase';
import { INDIA_PUBLIC_PRODUCT_COLUMNS, toStorefrontProduct } from './india-only.mjs';

const allowedDepartments = ['Baby', 'Boys', 'Girls', 'Maternity'];

const demo = [
  { id: 'demo1', name: 'SOFT COTTON BABY SET', slug: 'soft-cotton-baby-set', category: 'Baby', material: 'Cotton', description: 'Soft cotton everyday set for little ones.', mrp: 799, sale_price: 599, stock_qty: 20, sizes: ['0-3M', '3-6M', '6-9M'], is_featured: true },
];

export async function getProducts() {
  if (supabaseAdmin) {
    const { data, error } = await supabaseAdmin
      .from('products')
      .select(INDIA_PUBLIC_PRODUCT_COLUMNS)
      .eq('is_active', true)
      .in('category', allowedDepartments)
      .order('created_at', { ascending: false });

    if (!error && data) return data.map(toStorefrontProduct);
  }

  // Demo catalogue is strictly a local-development fallback. Never show sample
  // products in production when the database is missing or unavailable.
  if (process.env.NODE_ENV === 'production') return [];

  return demo
    .filter(product => allowedDepartments.includes(product.category))
    .map(toStorefrontProduct);
}

export async function getProduct(slug) {
  return (await getProducts()).find(product => product.slug === slug) || null;
}
