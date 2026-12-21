import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { isAdminRequest } from '@/lib/admin-auth';
import { getProductArchiveUpdate, isValidHsnCode, isValidGstRate, normalizeSizeStock } from '@/lib/india-only.mjs';
import { readJsonBodyLimited } from '@/lib/request-body.mjs';

export const dynamic = 'force-dynamic';

function databaseErrorResponse(error) {
  // Keep database internals, schema hints and deployment identifiers out of API responses.
  console.error('Admin product database operation failed:', { code: error?.code || null });
  return NextResponse.json({ error: 'Product storage request failed. Please retry or contact support.' }, { status: 500 });
}

export async function GET(request) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  }
  if (!supabaseAdmin) {
    return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });
  }

  const params = new URL(request.url).searchParams;
  const categories = ['Baby', 'Boys', 'Girls', 'Maternity'];
  const category = params.get('category');
  if (category && !categories.includes(category)) {
    return NextResponse.json({ error: 'Invalid product category filter' }, { status: 400 });
  }
  const rawSearch = (params.get('search') || '').trim().slice(0, 100);
  const search = rawSearch.replace(/[%_]/g, '').trim();
  const page = params.has('page') ? Number(params.get('page')) : 1;
  const pageSize = params.has('page_size') ? Number(params.get('page_size')) : 100;
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000 ||
      !Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    return NextResponse.json({ error: 'Page must be 1–100000 and page_size must be 1–100.' }, { status: 400 });
  }
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const columns = 'id,name,slug,category,description,mrp,sale_price,fabric_details,care_instructions,stock_qty,stock_by_size,sizes,image_url,image_urls,is_active,is_featured,created_at,hsn_code,gst_rate,color,gender,age_group,item_group_id,product_type,google_product_category';
  let productQuery = supabaseAdmin.from('products')
    .select(columns, { count: 'exact' }).order('created_at', { ascending: false });
  if (category) productQuery = productQuery.eq('category', category);
  if (search) productQuery = productQuery.ilike('name', `%${search}%`);
  let { data, error, count } = await productQuery.range(from, to);
  let gstFieldsPending = false;
  if (error && /hsn_code|gst_rate|schema cache/i.test(error.message || '')) {
    gstFieldsPending = true;
    let fallbackQuery = supabaseAdmin.from('products')
      .select('id,name,slug,category,description,mrp,sale_price,fabric_details,care_instructions,stock_qty,stock_by_size,sizes,image_url,image_urls,is_active,is_featured,created_at', { count: 'exact' })
      .order('created_at', { ascending: false });
    if (category) fallbackQuery = fallbackQuery.eq('category', category);
    if (search) fallbackQuery = fallbackQuery.ilike('name', `%${search}%`);
    const fallback = await fallbackQuery.range(from, to);
    data = fallback.data; error = fallback.error; count = fallback.count;
  }
  if (error) return databaseErrorResponse(error);

  const [categoryResults, lowStockResult, catalogueTotalResult] = await Promise.all([
    Promise.all(categories.map(category => supabaseAdmin.from('products')
      .select('id', { count: 'exact', head: true })
      .eq('category', category)
      .eq('is_active', true))),
    supabaseAdmin.from('products')
      .select('id,name,category,stock_qty', { count: 'exact' })
      .eq('is_active', true)
      .lte('stock_qty', 5)
      .order('stock_qty', { ascending: true })
      .limit(8),
    category || search
      ? supabaseAdmin.from('products').select('id', { count: 'exact', head: true })
      : Promise.resolve({ count: Number(count) || 0, error: null }),
  ]);
  const categoryCounts = {};
  let categoryCountsAvailable = true;
  categoryResults.forEach((result, index) => {
    if (result.error) {
      categoryCountsAvailable = false;
      console.error('Admin product category count failed:', { code: result.error.code || null });
    } else {
      categoryCounts[categories[index]] = Number(result.count) || 0;
    }
  });
  if (lowStockResult.error) {
    console.error('Admin low-stock summary failed:', { code: lowStockResult.error.code || null });
  }

  return NextResponse.json({
    products: data || [],
    total: Number(count) || 0,
    catalogue_total: catalogueTotalResult.error ? null : Number(catalogueTotalResult.count) || 0,
    page,
    page_size: pageSize,
    total_pages: Math.ceil((Number(count) || 0) / pageSize),
    category_counts: categoryCountsAvailable ? categoryCounts : null,
    low_stock_count: lowStockResult.error ? null : Number(lowStockResult.count) || 0,
    low_stock_products: lowStockResult.error ? [] : (lowStockResult.data || []),
    gst_fields_pending: gstFieldsPending,
  }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
}

export async function POST(request) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  }
  if (!supabaseAdmin) {
    return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });
  }

  try {
    const parsedBody = await readJsonBodyLimited(request, 32 * 1024);
    if (parsedBody.error) return NextResponse.json({ error: parsedBody.status === 413 ? 'Product request is too large.' : 'Invalid product request.' }, { status: parsedBody.status });
    const body = parsedBody.data;
    if (typeof body.name !== 'string' || !body.name.trim() || typeof body.slug !== 'string' || !body.slug.trim()) {
      return NextResponse.json({ error: 'Product name and slug are required.' }, { status: 400 });
    }

    const mrp = Number(body.mrp);
    const salePrice = Number(body.sale_price);
    const stockQty = Number(body.stock_qty);
    if (![mrp, salePrice, stockQty].every(Number.isFinite) || mrp < 0 || salePrice < 0 || !Number.isInteger(stockQty) || stockQty < 0) {
      return NextResponse.json({ error: 'Enter valid non-negative prices and stock quantity.' }, { status: 400 });
    }
    const hsnCode = String(body.hsn_code || '').trim();
    const gstRateInput = body.gst_rate === '' || body.gst_rate == null ? null : Number(body.gst_rate);
    if ((hsnCode && !isValidHsnCode(hsnCode)) || (gstRateInput !== null && !isValidGstRate(gstRateInput)) || Boolean(hsnCode) !== (gstRateInput !== null)) {
      return NextResponse.json({ error: 'Enter both a valid 4–8 digit HSN code and a valid GST rate from 0 to 100.' }, { status: 400 });
    }
    const allowedCategories = ['Baby', 'Boys', 'Girls', 'Maternity'];
    const category = typeof body.category === 'string' ? body.category.trim() : 'Baby';
    const slug = body.slug.trim();
    if (!allowedCategories.includes(category)) {
      return NextResponse.json({ error: 'Choose one of the supported India store categories: Baby, Boys, Girls or Maternity.' }, { status: 400 });
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 180) {
      return NextResponse.json({ error: 'Product slug must use lowercase letters, numbers and single hyphens only.' }, { status: 400 });
    }
    if (!Array.isArray(body.sizes) || body.sizes.some((size) => typeof size !== 'string' || !size.trim()) || new Set(body.sizes.map((size) => size.trim())).size !== body.sizes.length) {
      return NextResponse.json({ error: 'Product sizes must be a list of unique, non-empty size names.' }, { status: 400 });
    }
    if (salePrice > mrp) {
      return NextResponse.json({ error: 'Sale price cannot be higher than the MRP.' }, { status: 400 });
    }

    const apparel = { color: String(body.color || '').trim(), gender: String(body.gender || '').trim().toLowerCase(), age_group: String(body.age_group || '').trim().toLowerCase(), item_group_id: String(body.item_group_id || '').trim(), product_type: String(body.product_type || '').trim(), google_product_category: String(body.google_product_category || '').trim() };
    if (apparel.gender && !['male','female','unisex'].includes(apparel.gender)) return NextResponse.json({ error: 'Gender must be male, female or unisex.' }, { status: 400 });
    if (apparel.age_group && !['newborn','infant','toddler','kids','adult'].includes(apparel.age_group)) return NextResponse.json({ error: 'Choose a valid Google age group.' }, { status: 400 });
    const apparelAttributeLimits = { color: 100, gender: 20, age_group: 20, item_group_id: 128, product_type: 250, google_product_category: 250 };
    if (Object.entries(apparelAttributeLimits).some(([field, maxLength]) => apparel[field].length > maxLength)) {
      return NextResponse.json({ error: 'One or more Merchant Center attributes exceed their supported field length.' }, { status: 400 });
    }
    const product = { ...apparel,
      name: body.name.trim(),
      slug,
      category,
      description: body.description || '',
      mrp,
      sale_price: salePrice,
      fabric_details: String(body.fabric_details || '').trim(),
      care_instructions: String(body.care_instructions || '').trim(),
      stock_qty: Math.floor(stockQty),
      sizes: body.sizes.map((size) => size.trim()),
      image_url: body.image_url || null,
      is_featured: Boolean(body.is_featured),
      is_active: body.is_active !== false
    };

    if (hsnCode && gstRateInput !== null) { product.hsn_code = hsnCode; product.gst_rate = gstRateInput; }

    if (body.stock_by_size !== undefined && body.stock_by_size !== null) {
      const normalizedStock = normalizeSizeStock(product.sizes, body.stock_by_size);
      if (normalizedStock.error) return NextResponse.json({ error: normalizedStock.error }, { status: 400 });
      product.stock_by_size = normalizedStock.value;
      product.stock_qty = normalizedStock.total;
    }

    // Product creation must never upsert on slug: a duplicate slug could silently
    // overwrite an existing catalogue item. Existing admin edits include the
    // product UUID and update only that row; new products use INSERT.
    const selection = hsnCode
      ? 'id,name,slug,category,description,mrp,sale_price,fabric_details,care_instructions,stock_qty,stock_by_size,sizes,image_url,image_urls,is_active,is_featured,created_at,hsn_code,gst_rate,color,gender,age_group,item_group_id,product_type,google_product_category'
      : 'id,name,slug,category,description,mrp,sale_price,fabric_details,care_instructions,stock_qty,stock_by_size,sizes,image_url,image_urls,is_active,is_featured,created_at,color,gender,age_group,item_group_id,product_type,google_product_category';
    const mutation = typeof body.id === 'string' && body.id.trim()
      ? supabaseAdmin.from('products').update(product).eq('id', body.id.trim())
      : supabaseAdmin.from('products').insert(product);
    const { data, error } = await mutation.select(selection).single();

    if (error?.code === '23505') {
      return NextResponse.json({ error: 'A product with this slug already exists. Choose a different product slug.' }, { status: 409 });
    }
    if (error) return databaseErrorResponse(error);

    if (product.is_featured) {
      const { error: clearCoverError } = await supabaseAdmin
        .from('products')
        .update({ is_featured: false })
        .eq('category', product.category)
        .neq('id', data.id);
      if (clearCoverError) {
        console.error('Admin category cover cleanup failed:', { code: clearCoverError.code || null });
        return NextResponse.json({ success: true, product: data, warning: 'Product saved, but the previous category cover could not be cleared.' });
      }
    }

    return NextResponse.json({ success: true, product: data });
  } catch (error) {
    console.error('Admin product save failed:', { code: error?.code || null });
    return NextResponse.json({ error: 'Product save failed.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  }
  if (!supabaseAdmin) {
    return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });
  }

  try {
    const parsedBody = await readJsonBodyLimited(request, 8 * 1024);
    if (parsedBody.error) return NextResponse.json({ error: parsedBody.status === 413 ? 'Product archive request is too large.' : 'Invalid product archive request.' }, { status: parsedBody.status });
    const body = parsedBody.data;
    const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
    if (!slug || slug.length > 180) {
      return NextResponse.json({ error: 'A valid product slug is required.' }, { status: 400 });
    }

    const { data: product, error: readError } = await supabaseAdmin
      .from('products')
      .select('id,slug,is_active')
      .eq('slug', slug)
      .maybeSingle();

    if (readError) return databaseErrorResponse(readError);
    if (!product) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    if (!product.is_active) {
      return NextResponse.json({ success: true, archived: true, slug: product.slug });
    }

    // Keep the product row and all Storage objects. Existing order snapshots,
    // invoice references and historical reporting must remain recoverable.
    const { data, error } = await supabaseAdmin
      .from('products')
      .update(getProductArchiveUpdate())
      .eq('id', product.id)
      .select('id,slug,is_active,is_featured')
      .single();

    if (error) return databaseErrorResponse(error);
    return NextResponse.json({ success: true, archived: true, product: data });
  } catch {
    return NextResponse.json({ error: 'Product could not be archived. Please try again.' }, { status: 500 });
  }
}
