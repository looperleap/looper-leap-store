'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import StoreHeader from '@/components/StoreHeader';
import ProductCard from '@/components/ProductCard';
import { WISHLIST_EVENT, WISHLIST_STORAGE_KEY, normalizeWishlist } from '@/lib/wishlist.mjs';

function readWishlist() {
  try { return normalizeWishlist(JSON.parse(window.localStorage.getItem(WISHLIST_STORAGE_KEY) || '[]')); }
  catch { return []; }
}

export default function WishlistPage() {
  const [items, setItems] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const refresh = () => setItems(readWishlist());
    refresh();
    setLoaded(true);
    window.addEventListener(WISHLIST_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(WISHLIST_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  function clearWishlist() {
    try {
      window.localStorage.removeItem(WISHLIST_STORAGE_KEY);
      setItems([]);
      window.dispatchEvent(new Event(WISHLIST_EVENT));
    } catch {}
  }

  return (
    <main className="ll-storefront ll-collection-page">
      <StoreHeader />
      <section className="ll-collection-content" style={{ minHeight: '60vh' }}>
        <div className="ll-collection-heading">
          <div><p className="ll-eyebrow">YOUR SAVED LOOPER LEAP FAVOURITES</p><h1>My Wishlist</h1></div>
          {items.length > 0 && <button type="button" onClick={clearWishlist} style={{ border: '1px solid #cdb78e', background: 'transparent', padding: '10px 16px', cursor: 'pointer' }}>CLEAR ALL</button>}
        </div>
        {!loaded ? <p>Loading wishlist…</p> : items.length ? (
          <div className="ll-product-grid">{items.map(item => <ProductCard key={item.id || item.slug} product={item} />)}</div>
        ) : (
          <div className="ll-empty-state"><h2>Your wishlist is waiting.</h2><p>Save pieces you love and find them here whenever you return.</p><Link href="/shop" className="ll-matte-button">EXPLORE THE COLLECTION ↗</Link></div>
        )}
      </section>
    </main>
  );
}
