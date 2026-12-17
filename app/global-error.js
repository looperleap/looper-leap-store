'use client';

export default function GlobalError({ reset }) {
  return <html lang="en"><body><main style={{ minHeight: '100vh', display: 'grid', placeContent: 'center', padding: 24, textAlign: 'center', fontFamily: 'Arial, sans-serif' }}>
    <h1>LOOPER LEAP</h1><h2>We are fixing something</h2><p>The store could not load this page. Please try again shortly.</p>
    <button onClick={() => reset()} style={{ padding: '12px 20px', border: 0, borderRadius: 8, background: '#111827', color: '#fff', cursor: 'pointer' }}>Try again</button>
  </main></body></html>;
}
