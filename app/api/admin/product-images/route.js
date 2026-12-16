import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { supabaseAdmin } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function authorized(request) {
  const password = request.headers.get('x-admin-password');
  return Boolean(process.env.ADMIN_PASSWORD && password === process.env.ADMIN_PASSWORD);
}

export async function POST(request) {
  if (!authorized(request)) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });

  try {
    const form = await request.formData();
    const slug = String(form.get('slug') || '').trim();
    const files = form.getAll('images').filter((item) => item && typeof item.arrayBuffer === 'function');
    const replace = form.get('replace') === 'true';
    if (!slug) return NextResponse.json({ error: 'Product slug is required.' }, { status: 400 });
    if (!files.length) return NextResponse.json({ error: 'Choose at least one image.' }, { status: 400 });
    if (files.length > 8) return NextResponse.json({ error: 'You can upload up to 8 images at a time.' }, { status: 400 });

    const { data: product, error: productError } = await supabaseAdmin
      .from('products').select('id,image_url,image_urls').eq('slug', slug).single();
    if (productError || !product) return NextResponse.json({ error: 'Product not found. Save the product first.' }, { status: 404 });

    const current = Array.isArray(product.image_urls) && product.image_urls.length
      ? product.image_urls
      : (product.image_url ? [product.image_url] : []);
    if (!replace && current.length + files.length > 8) {
      return NextResponse.json({ error: `This product already has ${current.length} image(s). Maximum is 8.` }, { status: 400 });
    }

    const uploaded = [];
    for (const file of files) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        return NextResponse.json({ error: 'Only JPG, PNG and WebP images are allowed.' }, { status: 400 });
      }
      if (file.size > 8 * 1024 * 1024) {
        return NextResponse.json({ error: 'Each image must be 8 MB or smaller.' }, { status: 400 });
      }
      const extension = file.type === 'image/jpeg' ? 'jpg' : file.type === 'image/png' ? 'png' : 'webp';
      const path = `${slug}/${randomUUID()}.${extension}`;
      const { error: uploadError } = await supabaseAdmin.storage
        .from('product-images')
        .upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false });
      if (uploadError) throw uploadError;
      const { data } = supabaseAdmin.storage.from('product-images').getPublicUrl(path);
      uploaded.push(data.publicUrl);
    }

    const images = (replace ? uploaded : [...current, ...uploaded]).slice(0, 8);
    const { data: updated, error: updateError } = await supabaseAdmin
      .from('products')
      .update({ image_urls: images, image_url: images[0] || null })
      .eq('id', product.id)
      .select('id,slug,image_url,image_urls')
      .single();
    if (updateError) throw updateError;

    return NextResponse.json({ success: true, product: updated, uploadedCount: uploaded.length });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Image upload failed.' }, { status: 500 });
  }
}

export async function PUT(request) {
  if (!authorized(request)) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });
  try {
    const body = await request.json();
    const slug = String(body.slug || '').trim();
    const images = Array.isArray(body.images) ? body.images : [];
    if (!slug || images.length > 8 || images.some((url) => typeof url !== 'string')) {
      return NextResponse.json({ error: 'Invalid product image list.' }, { status: 400 });
    }
    const { data: product, error: readError } = await supabaseAdmin
      .from('products').select('id,image_url,image_urls').eq('slug', slug).single();
    if (readError || !product) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    const previous = Array.isArray(product.image_urls) && product.image_urls.length
      ? product.image_urls
      : (product.image_url ? [product.image_url] : []);
    if (images.some((url) => !previous.includes(url))) {
      return NextResponse.json({ error: 'Image list contains an unknown image.' }, { status: 400 });
    }
    const { data: updated, error: updateError } = await supabaseAdmin
      .from('products').update({ image_urls: images, image_url: images[0] || null })
      .eq('id', product.id).select('id,slug,image_url,image_urls').single();
    if (updateError) throw updateError;

    const removedPaths = previous.filter((url) => !images.includes(url)).map((url) => {
      const marker = '/storage/v1/object/public/product-images/';
      const index = url.indexOf(marker);
      return index >= 0 ? decodeURIComponent(url.slice(index + marker.length)) : null;
    }).filter(Boolean);
    if (removedPaths.length) {
      const { error: removeError } = await supabaseAdmin.storage.from('product-images').remove(removedPaths);
      if (removeError) throw removeError;
    }
    return NextResponse.json({ success: true, product: updated });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Could not update product gallery.' }, { status: 500 });
  }
}
