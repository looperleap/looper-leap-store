import { createClient } from '@supabase/supabase-js';
import { INDIA_PUBLIC_PRODUCT_COLUMNS, toStorefrontProduct } from './india-only.mjs';

const allowedDepartments = ['Baby', 'Kids', 'Boys', 'Girls', 'Maternity'];
const DEFAULT_PAGE_SIZE = 24;
const MAX_PAGE_SIZE = 48;
const MAX_PAGE_NUMBER = 4167;

// Public catalogue reads use the public anon key and products SELECT RLS.
// Every customer query is bounded; never materialize the full product table.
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

function normalizeSearch(value) {
  if (typeof value !== 'string') return '';
  // Keep PostgREST OR expressions safe and bound user-controlled query size.
  return value.normalize('NFKC').trim().replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s+/g, ' ').slice(0, 80);
}

function normalizePage(value) {
  const page = Number.parseInt(value, 10);
  return Number.isSafeInteger(page) && page > 0 ? Math.min(page, MAX_PAGE_NUMBER) : 1;
}

function normalizePageSize(value) {
  const size = Number.parseInt(value, 10);
  return Number.isSafeInteger(size) && size > 0 ? Math.min(size, MAX_PAGE_SIZE) : DEFAULT_PAGE_SIZE;
}

function applyTextSearch(query, terms) {
  const safeTerms = terms.map(normalizeSearch).filter(Boolean);
  if (!safeTerms.length) return query;
  const clauses = [];
  for (const term of safeTerms) {
    const pattern = `%${term}%`;
    for (const field of ['name', 'description', 'fabric_details', 'category']) {
      clauses.push(`${field}.ilike.${pattern}`);
    }
  }
  return query.or(clauses.join(','));
}

function buildCatalogQuery(options = {}) {
  const category = typeof options.category === 'string' ? options.category.trim() : '';
  const search = normalizeSearch(options.search);
  const styleTerms = Array.isArray(options.styleTerms) ? options.styleTerms.slice(0, 12) : [];
  const page = normalizePage(options.page);
  const pageSize = normalizePageSize(options.pageSize);

  let query = supabasePublic
    .from('storefront_products')
    .select(INDIA_PUBLIC_PRODUCT_COLUMNS)
    .eq('is_active', true)
    .in('category', allowedDepartments);

  if (category && category !== 'All' && allowedDepartments.includes(category)) {
    query = query.eq('category', category);
  }
  if (search) query = applyTextSearch(query, [search]);
  if (styleTerms.length) query = applyTextSearch(query, styleTerms);

  if (options.featured === true) query = query.eq('is_featured', true);
  if (options.saleOnly === true) query = query.eq('is_on_sale', true);

  const sort = ['price-low-high', 'price-high-low'].includes(options.sort) ? options.sort : 'newest';
  if (sort === 'price-low-high') {
    query = query.order('sale_price', { ascending: true, nullsFirst: false });
  } else if (sort === 'price-high-low') {
    query = query.order('sale_price', { ascending: false, nullsFirst: false });
  } else {
    query = query.order('created_at', { ascending: false });
  }
  query = query.order('id', { ascending: false });

  const from = (page - 1) * pageSize;
  return { query: query.range(from, from + pageSize), page, pageSize };
}

async function attachStorefrontAvailability(rows) {
  if (!supabasePublic || !Array.isArray(rows) || rows.length === 0) return rows;
  const productIds = rows.map((row) => row.id).filter(Boolean);
  if (productIds.length === 0) return rows;

  const { data, error } = await supabasePublic.rpc('get_storefront_product_availability', {
    p_product_ids: productIds,
  });
  if (error) {
    // Older Staging/Production schemas may not have received the additive
    // migration yet. Preserve the existing fallback until it is applied.
    console.error('Public product availability RPC unavailable:', { code: error.code || null });
    return rows.map((row) => ({ ...row, in_stock: null, size_availability: null }));
  }

  const byId = new Map((Array.isArray(data) ? data : []).map((item) => [item.product_id, item]));
  return rows.map((row) => {
    const availability = byId.get(row.id);
    return {
      ...row,
      in_stock: availability ? availability.in_stock === true : false,
      size_availability: availability?.size_availability || null,
    };
  });
}

export async function getCatalogPage(options = {}) {
  if (!supabasePublic) {
    const products = process.env.NODE_ENV === 'production' ? [] : demo.map(toStorefrontProduct);
    return { products: products.slice(0, DEFAULT_PAGE_SIZE), page: 1, pageSize: DEFAULT_PAGE_SIZE, hasMore: false };
  }

  try {
    const { query, page, pageSize } = buildCatalogQuery(options);
    const { data, error } = await query;
    if (error) throw error;
    const rows = Array.isArray(data) ? data : [];
    const pageRows = rows.slice(0, pageSize);
    const enrichedRows = await attachStorefrontAvailability(pageRows);
    return {
      products: enrichedRows.map(toStorefrontProduct),
      page,
      pageSize,
      hasMore: rows.length > pageSize
    };
  } catch (error) {
    console.error('Public product catalogue query failed:', { code: error?.code || null });
    return { products: [], page: normalizePage(options.page), pageSize: normalizePageSize(options.pageSize), hasMore: false };
  }
}

export async function getProducts(options = {}) {
  const result = await getCatalogPage(options);
  return result.products;
}

export async function getProduct(slug) {
  const safeSlug = typeof slug === 'string' ? slug.trim().slice(0, 180) : '';
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(safeSlug)) return null;

  if (supabasePublic) {
    const { data, error } = await supabasePublic
      .from('storefront_products')
      .select(INDIA_PUBLIC_PRODUCT_COLUMNS)
      .eq('is_active', true)
      .in('category', allowedDepartments)
      .eq('slug', safeSlug)
      .maybeSingle();
    if (error) {
      console.error('Public product detail query failed:', { code: error?.code || null });
      return null;
    }
    if (!data) return null;
    const [enriched] = await attachStorefrontAvailability([data]);
    return toStorefrontProduct(enriched);
  }

  if (process.env.NODE_ENV === 'production') return null;
  const product = demo.find(item => item.slug === safeSlug);
  return product ? toStorefrontProduct(product) : null;
}

/**
 * Fetch a bounded product sitemap segment. Supabase projects commonly cap
 * PostgREST responses at 1,000 rows, so request pages in small concurrent
 * batches rather than attempting one oversized response.
 */
export async function getSitemapProducts({ start = 0, limit = 50000 } = {}) {
  const safeStart = Number.isSafeInteger(start) && start >= 0 ? start : 0;
  const safeLimit = Number.isSafeInteger(limit) && limit > 0 ? Math.min(limit, 50000) : 50000;
  if (!supabasePublic) return [];

  const pageSize = 1000;
  const ranges = [];
  for (let offset = safeStart; offset < safeStart + safeLimit; offset += pageSize) {
    ranges.push({ from: offset, to: Math.min(offset + pageSize - 1, safeStart + safeLimit - 1) });
  }

  const rows = [];
  for (let index = 0; index < ranges.length; index += 5) {
    const batch = ranges.slice(index, index + 5);
    const results = await Promise.all(batch.map(async ({ from, to }) => {
      const { data, error } = await supabasePublic
        .from('storefront_products')
        .select('id, slug, created_at')
        .eq('is_active', true)
        .in('category', allowedDepartments)
        .order('id', { ascending: true })
        .range(from, to);
      if (error) throw error;
      return Array.isArray(data) ? data : [];
    }));
    rows.push(...results.flat());
  }
  return rows;
}
