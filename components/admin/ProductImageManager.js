'use client';

import { useRef, useState } from 'react';

export default function ProductImageManager({ slug, password, initialImages = [], onUploaded }) {
  const inputRef = useRef(null);
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const existing = Array.isArray(initialImages) && initialImages.length ? initialImages : [];

  function chooseFiles(event) {
    const selected = Array.from(event.target.files || []);
    if (selected.length > 8) {
      setMessage('ஒரு Product-க்கு அதிகபட்சம் 8 படங்கள் மட்டுமே.');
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
        method: 'POST',
        headers: { 'x-admin-password': password },
        body
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Upload failed');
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

  return (
    <div style={{ marginTop: 12, padding: 12, border: '1px solid #e5e7eb', borderRadius: 12 }}>
      <strong>Product Images ({existing.length}/8)</strong>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 8, margin: '10px 0' }}>
        {existing.map((url, index) => (
          <div key={url} style={{ position: 'relative' }}>
            <img src={url} alt={`Product image ${index + 1}`} style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 8, border: index === 0 ? '2px solid #111' : '1px solid #ddd' }} />
            {index === 0 && <small style={{ display: 'block', textAlign: 'center' }}>Main</small>}
          </div>
        ))}
        {files.map((file, index) => (
          <div key={file.name + index}>
            <img src={URL.createObjectURL(file)} alt={file.name} style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 8 }} />
            <small style={{ display: 'block', textAlign: 'center' }}>New {index + 1}</small>
          </div>
        ))}
      </div>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={chooseFiles} disabled={busy || existing.length >= 8} />
      <p style={{ margin: '6px 0', fontSize: 12, color: '#666' }}>JPG, PNG, WebP · Max 8 MB each · {Math.max(0, 8 - existing.length)} slot(s) remaining</p>
      {files.length > 0 && <button type="button" className="kids-button" onClick={upload} disabled={busy} style={{ marginTop: 8 }}>{busy ? 'Uploading...' : `Upload ${files.length} image(s)`}</button>}
      {message && <p role="status" style={{ fontSize: 13 }}>{message}</p>}
    </div>
  );
}
