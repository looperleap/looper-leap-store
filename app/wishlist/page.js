'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import StoreHeader from '@/components/StoreHeader';
import BrandWordmark from '@/components/BrandWordmark';
import CountryPrice from '@/components/CountryPrice';

export default function WishlistPage() {
  const [items, setItems] = useState([]);
  const [loaded, setLoaded] = useState(false);

  function readWishlist() {
    try {
      const saved = JSON.parse(localStorage.getItem('looper-wishlist') || '[]');
      setItems(Array.isArray(saved) ? saved : []);
    } catch { setItems([]); }
    setLoaded(true);
  }

  useEffect(() => {
    readWishlist();
    const sync = () => readWishlist();
    window.addEventListener('ll-wishlist-change', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('ll-wishlist-change', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  function remove(slug) {
    const next = items.filter(item => item.slug !== slug);
    setItems(next);
    localStorage.setItem('looper-wishlist', JSON.stringify(next));
    window.dispatchEvent(new Event('ll-wishlist-change'));
  }

  return (
    <main className="ll-storefront ll-cart-page">
      <StoreHeader />
      <section className="ll-cart-content">
        <div className="ll-cart-heading"><p className="ll-eyebrow">YOUR SAVED FAVOURITES</p><h1>Wishlist</h1><p>{items.length} SAVED {items.length === 1 ? 'ITEM' : 'ITEMS'}</p></div>
        {!loaded ? <p className="ll-cart-loading">Loading wishlist…</p> : items.length === 0 ? (
          <div className="ll-cart-empty"><h2>Your wishlist is waiting.</h2><p>Save your favourite LOOPER LEAP styles and find them here later.</p><Link href="/shop" className="ll-matte-button">EXPLORE THE COLLECTION ↗</Link></div>
        ) : (
          <div className="ll-product-grid">
            {items.map(item => <article className="ll-product-card" key={item.slug}>
              <Link href={'/product/' + item.slug} className="ll-product-card-link">
                <div className="ll-product-card-image">{item.image_url ? <img src={item.image_url} alt={item.name} loading="lazy" /> : <div className="ll-product-placeholder">LOOPER LEAP</div>}</div>
                <div className="ll-product-card-info"><span className="ll-product-category">{item.category || 'LOOPER LEAP'}</span><h3>{item.name}</h3><div className="ll-product-prices"><strong><CountryPrice product={item} /></strong></div></div>
              </Link>
              <button type="button" onClick={() => remove(item.slug)} style={{ border:'1px solid #dedbd3', background:'#fffefa', padding:'9px 12px', marginTop:8 }}>Remove</button>
            </article>)}
          </div>
        )}
      </section>
      <footer className="ll-store-footer"><Link href="/" className="ll-store-footer-logo"><BrandWordmark /></Link><p>THE LEADER OF ELITE.</p><div><Link href="/shop">SHOP</Link><Link href="/account">ACCOUNT</Link><Link href="/cart">SHOPPING BAG</Link></div><small>© {new Date().getFullYear()} LOOPER LEAP. ALL RIGHTS RESERVED.</small></footer>
    </main>
  );
}
