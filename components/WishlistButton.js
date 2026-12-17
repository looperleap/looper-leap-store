'use client';

import { useEffect, useState } from 'react';
import {
  WISHLIST_EVENT, WISHLIST_STORAGE_KEY, isInWishlist, normalizeWishlist, toggleWishlistItem
} from '@/lib/wishlist.mjs';

function readWishlist() {
  try { return normalizeWishlist(JSON.parse(window.localStorage.getItem(WISHLIST_STORAGE_KEY) || '[]')); }
  catch { return []; }
}

export default function WishlistButton({ product, compact = false }) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const refresh = () => setSaved(isInWishlist(readWishlist(), product));
    refresh();
    window.addEventListener(WISHLIST_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(WISHLIST_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [product]);

  function toggle(event) {
    event.preventDefault();
    event.stopPropagation();
    const next = toggleWishlistItem(readWishlist(), product);
    try {
      window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(next));
      setSaved(isInWishlist(next, product));
      window.dispatchEvent(new Event(WISHLIST_EVENT));
    } catch {
      setSaved(false);
    }
  }

  return (
    <button type="button" onClick={toggle} aria-pressed={saved}
      aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
      title={saved ? 'Remove from wishlist' : 'Add to wishlist'}
      style={{
        position: compact ? 'absolute' : 'static', top: compact ? 12 : undefined, right: compact ? 12 : undefined,
        zIndex: 2, width: 40, height: 40, borderRadius: '50%', border: '1px solid #d8c8ad',
        background: '#fffdf9', color: saved ? '#a14b56' : '#45413b', fontSize: 21,
        display: 'inline-grid', placeItems: 'center', cursor: 'pointer', boxShadow: '0 2px 10px #00000012'
      }}>
      {saved ? '♥' : '♡'}
    </button>
  );
}
