import { createClient } from '@supabase/supabase-js';
import { INDIA_PUBLIC_PRODUCT_COLUMNS, toStorefrontProduct } from './india-only.mjs';

const allowedDepartments = ['Baby', 'Boys', 'Girls', 'Maternity'];

// Public catalogue reads must use the staging/production project's public anon
// key and the products SELECT RLS policy. Never make storefront visibility
// depend on the privileged service-role key.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabasePublic = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    })
  : null;

const demo = [
  { id: 'demo1', name: 'SOFT COTTON BABY SET', slug: 'soft-cotton-baby-set', category: 'Baby', material: 'Cotton', description: 'Soft cotton everyday set for little ones.', mrp: 799, sale_price: 599, stock_qty: 20, sizes: ['0-3M', '3-6M', '6-9M'], is_featured: true },
];

export async function getProducts() {
  if (supabasePublic) {
    const { data, error } = await supabasePublic
      .from('storefront_products')
      .select(INDIA_PUBLIC_PRODUCT_COLUMNS)
      .eq('is_active', true)
      .in('category', allowedDepartments)
      .order('created_at', { ascending: false });

    if (!error && data) return data.map(toStorefrontProduct);
    // Fail closed in production; the server log records only a safe error code.
    console.error('Public product catalogue query failed:', { code: error?.code || null });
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
