import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { isAdminRequest } from '@/lib/admin-auth';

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
    .select('id,name,slug,category,description,mrp,sale_price,country_pricing,fabric_details,care_instructions,stock_qty,stock_by_size,sizes,image_url,image_urls,is_active,is_featured,created_at')
    .order('created_at', { ascending: false });

  if (error) return databaseErrorResponse(error);
  return NextResponse.json({ products: data || [] });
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
    if (!body.name?.trim() || !body.slug?.trim()) {
      return NextResponse.json({ error: 'Product name and slug are required.' }, { status: 400 });
    }

    const allowedCategories = ['Baby', 'Boys', 'Girls', 'Nightwear', 'Maternity'];
    const category = String(body.category || 'Baby').trim();
    if (!allowedCategories.includes(category)) {
      return NextResponse.json({ error: 'Choose a valid LOOPER LEAP category.' }, { status: 400 });
    }
    const slug = String(body.slug).trim().toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      return NextResponse.json({ error: 'Product slug may contain lowercase letters, numbers and single hyphens only.' }, { status: 400 });
    }

    const mrp = Number(body.mrp);
    const salePrice = Number(body.sale_price);
    const stockQty = Number(body.stock_qty);
    if (![mrp, salePrice, stockQty].every(Number.isFinite) || mrp <= 0 || salePrice <= 0 || salePrice > mrp || !Number.isInteger(stockQty) || stockQty < 0) {
      return NextResponse.json({ error: 'Enter valid non-negative prices and stock quantity.' }, { status: 400 });
    }

    const product = {
      name: body.name.trim(),
      slug,
      category,
      description: body.description || '',
      mrp,
      sale_price: salePrice,
      country_pricing: body.country_pricing && typeof body.country_pricing === 'object' && !Array.isArray(body.country_pricing) ? body.country_pricing : {},
      fabric_details: String(body.fabric_details || '').trim(),
      care_instructions: String(body.care_instructions || '').trim(),
      stock_qty: Math.floor(stockQty),
      sizes: Array.isArray(body.sizes) ? [...new Set(body.sizes.map(size => String(size).trim()).filter(Boolean))] : [],
      image_url: body.image_url || null,
      is_featured: Boolean(body.is_featured),
      is_active: body.is_active !== false
    };

    for (const code of ['AE', 'SA']) {
      const price = product.country_pricing[code];
      if (price === undefined) continue;
      if (!price || typeof price !== 'object' || Array.isArray(price)) {
        return NextResponse.json({ error: 'Country prices must be valid objects.' }, { status: 400 });
      }
      const localMrp = Number(price.mrp || 0);
      const localSale = Number(price.sale_price || 0);
      if (![localMrp, localSale].every(Number.isFinite) || localMrp < 0 || localSale < 0 || (price.enabled === true && (localMrp <= 0 || localSale <= 0 || localSale > localMrp))) {
        return NextResponse.json({ error: 'Enter valid MRP and sale price for each enabled country.' }, { status: 400 });
      }
      product.country_pricing[code] = { mrp: localMrp, sale_price: localSale, enabled: price.enabled === true };
    }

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
      .select()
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
    const slug = String(body.slug || '').trim();
    if (!slug) return NextResponse.json({ error: 'Product slug is required.' }, { status: 400 });

    const { data: product, error: readError } = await supabaseAdmin
      .from('products')
      .select('id,slug,image_url,image_urls')
      .eq('slug', slug)
      .single();
    if (readError || !product) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    const marker = '/storage/v1/object/public/product-images/';
    const imageUrls = [...new Set([
      ...(Array.isArray(product.image_urls) ? product.image_urls : []),
      product.image_url
    ].filter(Boolean))];
    const storagePaths = imageUrls.map((url) => {
      const index = url.indexOf(marker);
      if (index < 0) return null;
      try {
        return decodeURIComponent(url.slice(index + marker.length));
      } catch {
        return null;
      }
    }).filter(Boolean);

    const { error: deleteError } = await supabaseAdmin
      .from('products')
      .delete()
      .eq('id', product.id);
    if (deleteError) return databaseErrorResponse(deleteError);

    let storageWarning = null;
    if (storagePaths.length) {
      const { error: storageError } = await supabaseAdmin.storage
        .from('product-images')
        .remove(storagePaths);
      if (storageError) storageWarning = 'Product deleted, but some stored images could not be removed.';
    }

    return NextResponse.json({ success: true, deletedSlug: slug, warning: storageWarning });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Product delete failed.' }, { status: 500 });
  }
}
