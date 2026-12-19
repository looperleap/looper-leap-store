'use client';

import { useEffect, useRef, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

export default function ProductImageManager({ slug, initialImages = [], onUploaded }) {
  const inputRef = useRef(null);
  const [images, setImages] = useState(initialImages);
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [filePreviews, setFilePreviews] = useState([]);

  useEffect(() => {
    const previews = files.map((file) => ({ name: file.name, url: URL.createObjectURL(file) }));
    setFilePreviews(previews);
    return () => previews.forEach((preview) => URL.revokeObjectURL(preview.url));
  }, [files]);

  useEffect(() => {
    setImages(initialImages);
  }, [initialImages]);

  function chooseFiles(event) {
    const selected = Array.from(event.target.files || []);
    if (selected.length + images.length > 8) {
      setMessage(`மொத்தம் 8 படங்கள் மட்டுமே. இப்போது ${images.length} உள்ளது.`);
      event.target.value = '';
      return;
    }
    setFiles(selected);
    setMessage('');
  }

  async function upload() {
    if (!files.length) return;
    setBusy(true);
    setMessage('');
    try {
      const body = new FormData();
      body.append('slug', slug);
      body.append('replace', 'false');
      files.forEach((file) => body.append('images', file));
      const response = await fetch('/api/admin/product-images', {
        method: 'POST', headers: { Authorization: `Bearer ${(await getSupabaseBrowserClient().auth.getSession()).data.session.access_token}` }, body
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Upload failed');
      setImages(result.product.image_urls || []);
      setFiles([]);
      if (inputRef.current) inputRef.current.value = '';
      setMessage(`${result.uploadedCount} image(s) uploaded successfully.`);
      onUploaded?.(result.product);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  function move(index, direction) {
    setImages((current) => {
      const next = [...current];
      const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function saveGallery(nextImages = images) {
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/admin/product-images', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${(await getSupabaseBrowserClient().auth.getSession()).data.session.access_token}` },
        body: JSON.stringify({ slug, images: nextImages })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Gallery update failed');
      setImages(result.product.image_urls || []);
      setMessage('Gallery updated.');
      onUploaded?.(result.product);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ marginTop: 12, padding: 12, border: '1px solid #e5e7eb', borderRadius: 12 }}>
      <strong>Product Images ({images.length}/8)</strong>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 8, margin: '10px 0' }}>
        {images.map((url, index) => (
          <div key={url} style={{ minWidth: 0 }}>
            <img src={url} alt={`Product image ${index + 1}`} style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 8, border: index === 0 ? '2px solid #111' : '1px solid #ddd' }} />
            <small style={{ display: 'block', textAlign: 'center' }}>{index === 0 ? 'Main image' : `Image ${index + 1}`}</small>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 4, marginTop: 4 }}>
              <button type="button" disabled={busy || index === 0} onClick={() => move(index, -1)} aria-label="Move image left">←</button>
              <button type="button" disabled={busy || index === images.length - 1} onClick={() => move(index, 1)} aria-label="Move image right">→</button>
              <button type="button" disabled={busy} onClick={() => setImages((current) => current.filter((_, i) => i !== index))} aria-label="Remove image">×</button>
            </div>
          </div>
        ))}
        {filePreviews.map((preview, index) => (
          <div key={preview.url}>
            <img src={preview.url} alt={preview.name} style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 8 }} />
            <small style={{ display: 'block', textAlign: 'center' }}>New {index + 1}</small>
          </div>
        ))}
      </div>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={chooseFiles} disabled={busy || images.length >= 8} />
      <p style={{ margin: '6px 0', fontSize: 12, color: '#666' }}>JPG, PNG, WebP · Max 8 MB each · {Math.max(0, 8 - images.length)} slot(s) remaining</p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {files.length > 0 && <button type="button" className="kids-button" onClick={upload} disabled={busy}>{busy ? 'Uploading...' : `Upload ${files.length} image(s)`}</button>}
        {images.join('|') !== initialImages.join('|') && <button type="button" className="kids-button" onClick={() => saveGallery()} disabled={busy}>{busy ? 'Saving...' : 'Save gallery order / removals'}</button>}
      </div>
      {message && <p role="status" style={{ fontSize: 13 }}>{message}</p>}
    </div>
  );
}
