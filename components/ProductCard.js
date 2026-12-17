'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import CountryPrice from '@/components/CountryPrice';

export default function ProductCard({ product }) {
  const image = product.image_urls?.[0] || product.image_url;
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    try {
      const wishlist = JSON.parse(localStorage.getItem('looper-wishlist') || '[]');
      setSaved(Array.isArray(wishlist) && wishlist.some(item => item.slug === product.slug));
    } catch { setSaved(false); }
  }, [product.slug]);

  function toggleWishlist(event) {
    event.preventDefault();
    event.stopPropagation();
    let wishlist = [];
    try {
      const stored = JSON.parse(localStorage.getItem('looper-wishlist') || '[]');
      wishlist = Array.isArray(stored) ? stored : [];
    } catch { wishlist = []; }
    const exists = wishlist.some(item => item.slug === product.slug);
    wishlist = exists ? wishlist.filter(item => item.slug !== product.slug) : [...wishlist, {
      id: product.id, slug: product.slug, name: product.name,
      category: product.category, image_url: image || '',
      sale_price: Number(product.sale_price || product.mrp || 0),
      mrp: Number(product.mrp || 0),
      country_pricing: product.country_pricing || {}
    }];
    localStorage.setItem('looper-wishlist', JSON.stringify(wishlist));
    setSaved(!exists);
    window.dispatchEvent(new Event('ll-wishlist-change'));
  }

  return (
    <article className="ll-product-card">
      <Link href={'/product/' + product.slug} className="ll-product-card-link">
        <div className="ll-product-card-image">
          {image ? <img src={image} alt={product.name} loading="lazy" /> : <div className="ll-product-placeholder">LOOPER LEAP</div>}
          <span className="ll-product-quick-view">VIEW PRODUCT ↗</span>
        </div>
        <div className="ll-product-card-info">
          <span className="ll-product-category">{product.category || 'LOOPER LEAP'}</span>
          <h3>{product.name}</h3>
          <div className="ll-product-prices"><strong><CountryPrice product={product} /></strong></div>
        </div>
      </Link>
      <button type="button" onClick={toggleWishlist} aria-pressed={saved} aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
        style={{ border:'1px solid #dedbd3', background:'#fffefa', color:'#202522', padding:'8px 11px', marginTop:8, cursor:'pointer', fontSize:12 }}>
        {saved ? '♥ Saved' : '♡ Wishlist'}
      </button>
    </article>
  );
}