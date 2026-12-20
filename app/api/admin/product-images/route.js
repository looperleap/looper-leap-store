import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { supabaseAdmin } from '@/lib/supabase';
import { readJsonBodyLimited, readBodyBytesLimited } from '@/lib/request-body.mjs';
import { isAdminRequest } from '@/lib/admin-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request) {
  const uploadedPaths = [];
  const contentLength = request.headers.get('content-length');
  const maximumRequestBytes = 8 * 8 * 1024 * 1024 + 64 * 1024;
  if (contentLength !== null && !/^\d+$/.test(contentLength)) {
    return NextResponse.json({ error: 'Invalid upload request length.' }, { status: 400 });
  }
  if (contentLength !== null && Number(contentLength) > maximumRequestBytes) {
    return NextResponse.json({ error: 'Image upload request exceeds the 64 MiB total limit.' }, { status: 413 });
  }
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });

  const boundedBody = await readBodyBytesLimited(request, maximumRequestBytes);
  if (boundedBody.error) {
    return NextResponse.json({ error: boundedBody.status === 413 ? 'Image upload request exceeds the 64 MiB total limit.' : 'Invalid image upload request.' }, { status: boundedBody.status });
  }

  try {
    let form;
    try {
      const boundedRequest = new Request(request.url, { method: 'POST', headers: request.headers, body: boundedBody.bytes });
      form = await boundedRequest.formData();
    } catch {
      return NextResponse.json({ error: 'Invalid image upload form.' }, { status: 400 });
    }
    const slug = String(form.get('slug') || '').trim();
    const files = form.getAll('images').filter((item) => item && typeof item.arrayBuffer === 'function');
    const replace = form.get('replace') === 'true';
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 180) return NextResponse.json({ error: 'Enter a valid product slug.' }, { status: 400 });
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

    // Validate every file before uploading any of them, so one invalid file
    // cannot leave earlier uploads orphaned in Storage.
    const fileBuffers = [];
    for (const file of files) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        return NextResponse.json({ error: 'Only JPG, PNG and WebP images are allowed.' }, { status: 400 });
      }
      if (file.size <= 0 || file.size > 8 * 1024 * 1024) {
        return NextResponse.json({ error: 'Each image must be greater than 0 bytes and 8 MB or smaller.' }, { status: 400 });
      }
      const bytes = Buffer.from(await file.arrayBuffer());
      const isJpeg = file.type === 'image/jpeg' && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
      const isPng = file.type === 'image/png' && bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
      const isWebp = file.type === 'image/webp' && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
      if (!isJpeg && !isPng && !isWebp) {
        return NextResponse.json({ error: 'Image content does not match its file type.' }, { status: 400 });
      }
      fileBuffers.push(bytes);
    }

    const uploaded = [];
    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      const extension = file.type === 'image/jpeg' ? 'jpg' : file.type === 'image/png' ? 'png' : 'webp';
      const path = `${slug}/${randomUUID()}.${extension}`;
      const { error: uploadError } = await supabaseAdmin.storage
        .from('product-images')
        .upload(path, fileBuffers[index], { contentType: file.type, upsert: false });
      if (uploadError) throw uploadError;
      uploadedPaths.push(path);
      const { data } = supabaseAdmin.storage.from('product-images').getPublicUrl(path);
      uploaded.push(data.publicUrl);
    }

    const images = (replace ? uploaded : [...current, ...uploaded]).slice(0, 8);
    const { data: updated, error: updateError } = await supabaseAdmin.rpc('update_product_image_gallery', {
      p_product_id: product.id,
      p_expected_image_url: product.image_url,
      p_expected_image_urls: product.image_urls || [],
      p_new_image_urls: images,
    });
    if (updateError) {
      if ((updateError.message || '').includes('PRODUCT_GALLERY_CONFLICT')) {
        return NextResponse.json({ error: 'Product gallery changed while these files were uploading. Refresh and retry; uploaded files were preserved.', uploadedFilesPreserved: true }, { status: 409 });
      }
      throw updateError;
    }

    return NextResponse.json({ success: true, product: updated, uploadedCount: uploaded.length });
  } catch (error) {
    console.error('Admin product image upload failed:', { code: error?.code || null });
    // Preserve any uploaded objects after an ambiguous database failure:
    // deleting them could break a product update that committed before a
    // network error was returned. Unreferenced objects can be reconciled later.
    return NextResponse.json({
      error: 'Image upload failed.',
      uploadedFilesPreserved: uploadedPaths.length > 0,
    }, { status: 500 });
  }
}

export async function PUT(request) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });
  try {
    const parsedBody = await readJsonBodyLimited(request, 8192);
    if (parsedBody.error) return NextResponse.json({ error: parsedBody.status === 413 ? 'Request body is too large.' : 'Invalid JSON request.' }, { status: parsedBody.status });
    const body = parsedBody.data;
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
    const { data: updated, error: updateError } = await supabaseAdmin.rpc('update_product_image_gallery', {
      p_product_id: product.id,
      p_expected_image_url: product.image_url,
      p_expected_image_urls: product.image_urls || [],
      p_new_image_urls: images,
    });
    if (updateError) {
      if ((updateError.message || '').includes('PRODUCT_GALLERY_CONFLICT')) {
        return NextResponse.json({ error: 'Product gallery changed concurrently. Refresh and retry.' }, { status: 409 });
      }
      throw updateError;
    }

    // Detach removed gallery URLs from the active product, but retain the
    // Storage objects so historical order snapshots and archived references
    // are not broken by an admin gallery edit.
    return NextResponse.json({ success: true, product: updated, detachedImageCount: previous.filter((url) => !images.includes(url)).length });
  } catch (error) {
    console.error('Admin product gallery update failed:', { code: error?.code || null });
    return NextResponse.json({ error: 'Could not update product gallery.' }, { status: 500 });
  }
}
