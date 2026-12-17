'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function ProductPurchase({ product }) {
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState('');
  const [added, setAdded] = useState(false);
  const [country, setCountry] = useState('IN');

  useEffect(() => {
    const read = () => {
      const match = document.cookie.match(/(?:^|; )ll-country=([^;]+)/);
      setCountry(match && ['IN', 'AE', 'SA'].includes(decodeURIComponent(match[1])) ? decodeURIComponent(match[1]) : 'IN');
    };
    read();
    window.addEventListener('ll-country-change', read);
    return () => window.removeEventListener('ll-country-change', read);
  }, []);

  const sizes = Array.isArray(product.sizes) ? product.sizes : [];
  const sizeAvailability = product.size_availability && typeof product.size_availability === 'object'
    ? product.size_availability
    : null;
  const productAvailable = product.in_stock !== false;
  const selectedSizeAvailable = !sizeAvailability || !selectedSize || sizeAvailability[selectedSize] === true;

  function addToCart() {
    setMessage('');
    if (country !== 'IN') {
      setMessage('International ordering is not open yet. Please contact LOOPER LEAP for availability.');
      return;
    }
    setAdded(false);
    if (!productAvailable || !selectedSizeAvailable) {
      setMessage('Currently unavailable.');
      return;
    }
    if (sizes.length > 0 && !selectedSize) {
      setMessage('Please select a size.');
      return;
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      setMessage('Please enter a quantity between 1 and 20.');
      return;
    }

    let cart = [];
    try {
      cart = JSON.parse(localStorage.getItem('looper-cart') || '[]');
      if (!Array.isArray(cart)) cart = [];
    } catch { cart = []; }

    const item = {
      id: product.id, slug: product.slug, name: product.name,
      sale_price: Number(product.sale_price || product.mrp || 0),
      mrp: Number(product.mrp || 0), image_url: product.image_urls?.[0] || product.image_url || '',
      country_pricing: product.country_pricing || {},
      size: selectedSize || 'Free Size', quantity
    };
    const existingIndex = cart.findIndex(p => p.id === item.id && p.size === item.size);
    if (existingIndex >= 0) {
      const newQuantity = Number(cart[existingIndex].quantity || 0) + quantity;
      if (newQuantity > 20) { setMessage('Maximum 20 items per product size.'); return; }
      cart[existingIndex] = { ...cart[existingIndex], quantity: newQuantity };
    } else cart.push(item);

    localStorage.setItem('looper-cart', JSON.stringify(cart));
    setAdded(true);
    setMessage('Product added to your shopping bag.');
  }

  const canAdd = country === 'IN' && productAvailable && selectedSizeAvailable;

  return (
    <div style={{ marginTop: 20 }}>
      {sizes.length > 0 && (
        <div style={{ marginBottom: 18 }}>
          <h3>Select Size</h3>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 10 }}>
            {sizes.map(size => {
              const unavailable = sizeAvailability && sizeAvailability[size] !== true;
              return (
                <button key={size} type="button" disabled={Boolean(unavailable)}
                  onClick={() => { setSelectedSize(size); setAdded(false); setMessage(''); }}
                  aria-pressed={selectedSize === size}
                  aria-label={unavailable ? size + ' - Currently unavailable' : size}
                  style={{
                    padding: '10px 16px', borderRadius: 3,
                    border: selectedSize === size ? '2px solid #08B8E8' : '1px solid #ccc',
                    background: selectedSize === size ? '#e8f9fe' : '#fff',
                    color: unavailable ? '#999' : '#202522',
                    fontWeight: 700,
                    cursor: unavailable ? 'not-allowed' : 'pointer',
                    opacity: unavailable ? .55 : 1,
                    textDecoration: unavailable ? 'line-through' : 'none'
                  }}>{size}{unavailable ? ' · Currently unavailable' : ''}</button>
              );
            })}
          </div>
        </div>
      )}
      <div style={{ marginBottom: 18 }}>
        <label htmlFor="product-quantity"><strong>Quantity: </strong></label>
        <input id="product-quantity" type="number" min="1" max="20" value={quantity}
          onChange={e => { setQuantity(Number(e.target.value)); setAdded(false); }}
          style={{ width: 78, padding: 9, marginLeft: 8, borderRadius: 3, border: '1px solid #ccc' }} />
      </div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button type="button" onClick={addToCart} disabled={!canAdd} className="kids-button"
          style={{ border: 0, cursor: canAdd ? 'pointer' : 'not-allowed', opacity: canAdd ? 1 : .5 }}>
          Add to Cart
        </button>
        {added && <Link href="/cart" className="kids-button">View Bag / Checkout →</Link>}
      </div>
      {country !== 'IN' && <p role="status" style={{ marginTop: 12, color: '#8a5a00', fontWeight: 700 }}>International ordering is being prepared. Please contact LOOPER LEAP for current availability.</p>}
      {!productAvailable && <p role="status" style={{ marginTop: 12, color: '#b42318', fontWeight: 700 }}>Currently unavailable.</p>}
      {message && <p role="status" aria-live="polite" style={{ marginTop: 12, color: added ? '#16834c' : '#b42318', fontWeight: 700 }}>{message}</p>}
    </div>
  );
}
