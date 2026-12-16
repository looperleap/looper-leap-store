'use client';

import { useState } from 'react';
import Link from 'next/link';

export default function ProductPurchase({ product }) {
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState('');
  const [added, setAdded] = useState(false);

  const sizes = Array.isArray(product.sizes) ? product.sizes : [];
  const stockBySize = product.stock_by_size && typeof product.stock_by_size === 'object' ? product.stock_by_size : null;
  const stock = Number(product.stock_qty || 0);
  const selectedStock = stockBySize && selectedSize ? Number(stockBySize[selectedSize] || 0) : stock;

  function addToCart() {
    setMessage('');
    setAdded(false);
    if (selectedStock <= 0) { setMessage('Sorry, this size is out of stock.'); return; }
    if (sizes.length > 0 && !selectedSize) { setMessage('Please select a size.'); return; }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > selectedStock) {
      setMessage(`Only ${selectedStock} items are available in this size.`); return;
    }

    let cart = [];
    try {
      cart = JSON.parse(localStorage.getItem('looper-cart') || '[]');
      if (!Array.isArray(cart)) cart = [];
    } catch { cart = []; }

    const item = {
      id: product.id, slug: product.slug, name: product.name,
      sale_price: Number(product.sale_price || product.mrp || 0),
      mrp: Number(product.mrp || 0), image_url: product.image_url || '',
      size: selectedSize || 'Free Size', quantity
    };
    const existingIndex = cart.findIndex(p => p.id === item.id && p.size === item.size);
    if (existingIndex >= 0) {
      const newQuantity = Number(cart[existingIndex].quantity || 0) + quantity;
      if (newQuantity > selectedStock) { setMessage(`Only ${selectedStock} items are available in this size.`); return; }
      cart[existingIndex] = { ...cart[existingIndex], quantity: newQuantity };
    } else cart.push(item);

    localStorage.setItem('looper-cart', JSON.stringify(cart));
    setAdded(true);
    setMessage('Product added to your shopping bag.');
  }

  return (
    <div style={{ marginTop: 20 }}>
      {sizes.length > 0 && (
        <div style={{ marginBottom: 18 }}>
          <h3>Select Size</h3>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 10 }}>
            {sizes.map(size => (
              <button key={size} type="button" onClick={() => { setSelectedSize(size); setAdded(false); }}
                aria-pressed={selectedSize === size}
                style={{
                  padding: '10px 16px', borderRadius: 3,
                  border: selectedSize === size ? '2px solid #08B8E8' : '1px solid #ccc',
                  background: selectedSize === size ? '#e8f9fe' : '#fff',
                  color: '#202522', fontWeight: 700, cursor: 'pointer'
                }}>{size}{stockBySize ? ` · ${Number(stockBySize[size] || 0) > 0 ? `${stockBySize[size]} left` : 'Out of stock'}` : ''}</button>
            ))}
          </div>
        </div>
      )}
      <div style={{ marginBottom: 18 }}>
        <label htmlFor="product-quantity"><strong>Quantity: </strong></label>
        <input id="product-quantity" type="number" min="1" max={selectedStock} value={quantity}
          onChange={e => { setQuantity(Number(e.target.value)); setAdded(false); }}
          style={{ width: 78, padding: 9, marginLeft: 8, borderRadius: 3, border: '1px solid #ccc' }} />
      </div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button type="button" onClick={addToCart} disabled={stock <= 0 || (stockBySize && selectedSize && selectedStock <= 0)} className="kids-button"
          style={{ border: 0, cursor: stock > 0 && (!stockBySize || !selectedSize || selectedStock > 0) ? 'pointer' : 'not-allowed', opacity: stock > 0 && (!stockBySize || !selectedSize || selectedStock > 0) ? 1 : .5 }}>
          Add to Cart
        </button>
        {added && <Link href="/cart" className="kids-button">View Bag / Checkout →</Link>}
      </div>
      {message && <p role="status" aria-live="polite" style={{ marginTop: 12, color: added ? '#16834c' : '#b42318', fontWeight: 700 }}>{message}</p>}
    </div>
  );
}
