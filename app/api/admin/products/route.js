import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const password = request.headers.get('x-admin-password');

    if (!process.env.ADMIN_PASSWORD ||
        password !== process.env.ADMIN_PASSWORD) {
      return NextResponse.json(
        { error: 'Unauthorized access' },
        { status: 401 }
      );
    }

    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Database is not configured' },
        { status: 500 }
      );
    }

    const body = await request.json();

    const product = {
      name: body.name,
      slug: body.slug,
      category: body.category || 'Baby',
      description: body.description || '',
      mrp: Number(body.mrp),
      sale_price: Number(body.sale_price),
      stock_qty: Number(body.stock_qty),
      sizes: body.sizes || [],
      image_url: body.image_url || null,
      is_featured: Boolean(body.is_featured),
      is_active: true
    };

    const { data, error } = await supabaseAdmin
      .from('products')
      .upsert(product, { onConflict: 'slug' })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({
      success: true,
      product: data
    });

  } catch (error) {
    return NextResponse.json(
      { error: error.message || 'Product save failed' },
      { status: 500 }
    );
  }
}
