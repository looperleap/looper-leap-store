'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';

export default function ProductGallery({ product }) {
  const images = Array.isArray(product.image_urls) && product.image_urls.length
    ? product.image_urls.slice(0, 8)
    : (product.image_url ? [product.image_url] : []);
  const [active, setActive] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);

  useEffect(() => {
    if (!zoomOpen) return;
    const onKeyDown = event => {
      if (event.key === 'Escape') setZoomOpen(false);
      if (event.key === 'ArrowRight') setActive(index => (index + 1) % images.length);
      if (event.key === 'ArrowLeft') setActive(index => (index - 1 + images.length) % images.length);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomOpen, images.length]);

  if (!images.length) {
    return <div style={{ minHeight: 350, display: 'grid', placeItems: 'center', background: '#f5f5f3', color: '#888' }}>Product image coming soon</div>;
  }

  return (
    <div>
      <button type="button" onClick={() => setZoomOpen(true)} aria-label="Zoom product image"
        style={{ width: '100%', border: 0, padding: 0, cursor: 'zoom-in', background: '#f7f7f5', display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
        <Image src={images[active]} alt={product.name + ' - select to zoom'} width={1200} height={1200}
          priority={active === 0} sizes="(max-width: 700px) 100vw, 55vw" style={{ width: '100%', height: 'auto', maxHeight: 460, objectFit: 'contain' }} />
      </button>
      <p style={{ fontSize: 11, color: '#777', textAlign: 'right', margin: '6px 0' }}>TAP IMAGE TO ZOOM</p>
      {images.length > 1 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 8, marginTop: 10 }}>
          {images.map((url, index) => (
            <button key={url} type="button" onClick={() => setActive(index)} aria-label={`View product image ${index + 1}`} aria-pressed={active === index} style={{ padding: 0, border: active === index ? '2px solid #111' : '1px solid #ddd', background: '#fff', cursor: 'pointer', position: 'relative', aspectRatio: '1' }}>
              <Image src={url} alt={`${product.name} view ${index + 1}`} fill sizes="(max-width: 700px) 22vw, 12vw" style={{ objectFit: 'cover' }} />
            </button>
          ))}
        </div>
      )}
      <small style={{ display: 'block', marginTop: 8, color: '#777' }}>{active + 1} / {images.length} images</small>
      {zoomOpen && <div role="dialog" aria-modal="true" aria-label={product.name + ' image zoom'} onClick={() => setZoomOpen(false)}
        style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(20,20,20,.94)', display: 'grid', placeItems: 'center', padding: 20 }}>
        <button type="button" onClick={() => setZoomOpen(false)} aria-label="Close image zoom"
          style={{ position: 'absolute', top: 18, right: 20, border: 0, background: 'transparent', color: '#fff', fontSize: 34, cursor: 'pointer' }}>×</button>
        {images.length > 1 && <button type="button" onClick={event => { event.stopPropagation(); setActive(index => (index - 1 + images.length) % images.length); }} aria-label="Previous image"
          style={{ position: 'absolute', left: 12, top: '50%', border: 0, background: '#ffffff22', color: '#fff', fontSize: 30, padding: '8px 14px', cursor: 'pointer' }}>‹</button>}
        <Image src={images[active]} alt={product.name + ' enlarged'} width={1600} height={1600} onClick={event => event.stopPropagation()}
          sizes="92vw" style={{ width: 'auto', height: 'auto', maxWidth: 'min(92vw, 1100px)', maxHeight: '86vh', objectFit: 'contain' }} />
        {images.length > 1 && <button type="button" onClick={event => { event.stopPropagation(); setActive(index => (index + 1) % images.length); }} aria-label="Next image"
          style={{ position: 'absolute', right: 12, top: '50%', border: 0, background: '#ffffff22', color: '#fff', fontSize: 30, padding: '8px 14px', cursor: 'pointer' }}>›</button>}
        <span style={{ position: 'absolute', bottom: 18, color: '#fff', fontSize: 12 }}>{active + 1} / {images.length}</span>
      </div>}
    </div>
  );
}
