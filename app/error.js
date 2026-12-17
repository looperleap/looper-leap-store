'use client';

import { useEffect } from 'react';

export default function StoreError({ error, reset }) {
  useEffect(() => { console.error('Storefront route error:', error); }, [error]);
  return <main style={{ minHeight: '60vh', display: 'grid', placeContent: 'center', padding: 24, textAlign: 'center' }}>
    <h1>Something went wrong</h1>
    <p>We could not load this page. Please try again.</p>
    <button onClick={() => reset()} style={{ padding: '12px 20px', border: 0, borderRadius: 8, background: '#111827', color: '#fff', cursor: 'pointer' }}>Try again</button>
    <a href="/" style={{ marginTop: 16 }}>Return to LOOPER LEAP</a>
  </main>;
}
