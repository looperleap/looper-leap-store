'use client';

import { useState } from 'react';

export default function ProductGallery({ product }) {
  const images = Array.isArray(product.image_urls) && product.image_urls.length
    ? product.image_urls.slice(0, 8)
    : (product.image_url ? [product.image_url] : []);
  const [active, setActive] = useState(0);

  if (!images.length) {
    return <div style={{ minHeight: 350, display: 'grid', placeItems: 'center', background: '#f5f5f3', color: '#888' }}>Product image coming soon</div>;
  }

  return (
    <div>
      <div style={{ background: '#f7f7f5', display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
        <img src={images[active]} alt={product.name} style={{ width: '100%', height: 460, objectFit: 'contain' }} />
      </div>
      {images.length > 1 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 8, marginTop: 10 }}>
          {images.map((url, index) => (
            <button key={url} type="button" onClick={() => setActive(index)} aria-label={`View product image ${index + 1}`} style={{ padding: 0, border: active === index ? '2px solid #111' : '1px solid #ddd', background: '#fff', cursor: 'pointer' }}>
              <img src={url} alt={`${product.name} view ${index + 1}`} style={{ display: 'block', width: '100%', aspectRatio: '1', objectFit: 'cover' }} />
            </button>
          ))}
        </div>
      )}
      <small style={{ display: 'block', marginTop: 8, color: '#777' }}>{active + 1} / {images.length} images</small>
    </div>
  );
}
