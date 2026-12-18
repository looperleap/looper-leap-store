import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { isAdminRequest } from '@/lib/admin-auth';
import { getProductArchiveUpdate, isValidHsnCode, isValidGstRate } from '@/lib/india-only.mjs';

export const dynamic = 'force-dynamic';

function databaseDiagnostic(error) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  let projectRef = 'unavailable';
  try {
    projectRef = new URL(url).hostname.split('.')[0] || 'unavailable';
  } catch {
    // Keep the diagnostic safe when the URL is missing or malformed.
  }
  const keyType = key.startsWith('sb_secret_')
    ? 'sb_secret'
    : key.startsWith('eyJ')
      ? 'JWT-style key'
      : key
        ? 'unknown key format'
        : 'missing';

  return {
    code: error?.code || null,
    details: error?.details || null,
    hint: error?.hint || null,
    projectRef,
    keyType
  };
}

function databaseErrorResponse(error) {
  return NextResponse.json({
    error: error?.message || 'Database request failed',
    diagnostic: databaseDiagnostic(error)
  }, { status: 500 });
}

export async function GET(request) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  }
  if (!supabaseAdmin) {
    return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });
  }

  const { data, error } = await supabaseAdmin
    .from('products')
    .select('id,name,slug,category,description,mrp,sale_price,fabric_details,care_instructions,stock_qty,stock_by_size,sizes,image_url,image_urls,is_active,is_featured,created_at,hsn_code,gst_rate')
    .order('created_at', { ascending: false });

  if (error && /hsn_code|gst_rate|schema cache/i.test(error.message || '')) {
    const fallback = await supabaseAdmin.from('products').select('id,name,slug,category,description,mrp,sale_price,fabric_details,care_instructions,stock_qty,stock_by_size,sizes,image_url,image_urls,is_active,is_featured,created_at').order('created_at', { ascending: false });
    if (fallback.error) return databaseErrorResponse(fallback.error);
    return NextResponse.json({ products: fallback.data || [], gst_fields_pending: true });
  }
  if (error) return databaseErrorResponse(error);
  return NextResponse.json({ products: data || [], gst_fields_pending: false });
}

export async function POST(request) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  }
  if (!supabaseAdmin) {
    return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });
  }

  try {
    const body = await request.json();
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

    const product = {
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

    if (body.stock_by_size && typeof body.stock_by_size === 'object' && !Array.isArray(body.stock_by_size)) {
      const cleanStock = {};
      for (const size of product.sizes) {
        const qty = Number(body.stock_by_size[size] ?? 0);
        if (!Number.isInteger(qty) || qty < 0) {
          return NextResponse.json({ error: 'Each size stock must be a whole number 0 or greater.' }, { status: 400 });
        }
        cleanStock[size] = qty;
      }
      product.stock_by_size = cleanStock;
      product.stock_qty = Object.values(cleanStock).reduce((sum, qty) => sum + qty, 0);
    }

    if (product.is_featured) {
      const { error: clearCoverError } = await supabaseAdmin
        .from('products')
        .update({ is_featured: false })
        .eq('category', product.category)
        .neq('slug', product.slug);
      if (clearCoverError) return databaseErrorResponse(clearCoverError);
    }

    const { data, error } = await supabaseAdmin
      .from('products')
      .upsert(product, { onConflict: 'slug' })
      .select(hsnCode ? 'id,name,slug,category,description,mrp,sale_price,fabric_details,care_instructions,stock_qty,stock_by_size,sizes,image_url,image_urls,is_active,is_featured,created_at,hsn_code,gst_rate' : 'id,name,slug,category,description,mrp,sale_price,fabric_details,care_instructions,stock_qty,stock_by_size,sizes,image_url,image_urls,is_active,is_featured,created_at')
      .single();

    if (error) return databaseErrorResponse(error);
    return NextResponse.json({ success: true, product: data });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Product save failed' }, { status: 500 });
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
    const body = await request.json();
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
