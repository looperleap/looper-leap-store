'use client';

import { useState } from 'react';

export default function AddToCart({ product }) {
  const [size, setSize] = useState(product.sizes?.[0] || 'Free Size');
  const [qty, setQty] = useState(1);

  function add() {
    try {
      const cart = JSON.parse(localStorage.getItem('ll_cart') || '[]');
      const key = `${product.id}_${size}`;
      const existing = cart.find((item) => item.key === key);
      if (existing) existing.qty = Number(existing.qty || 0) + qty;
      else cart.push({
        key,
        id: product.id,
        name: product.name,
        price: Number(product.sale_price || product.mrp || 0),
        size,
        qty,
        image_url: product.image_url || product.image_urls?.[0] || null
      });
      localStorage.setItem('ll_cart', JSON.stringify(cart));
      alert('Added to bag');
    } catch {
      alert('Unable to add this item. Please try again.');
    }
  }

  return (
    <div className="buy">
      <label>Size
        <select value={size} onChange={(event) => setSize(event.target.value)}>
          {(product.sizes?.length ? product.sizes : ['Free Size']).map((item) => <option key={item}>{item}</option>)}
        </select>
      </label>
      <label>Qty
        <input type="number" min="1" max="20" value={qty} onChange={(event) => setQty(Math.min(20, Math.max(1, Number(event.target.value) || 1)))} />
      </label>
      <button className="button" type="button" onClick={add}>Add to bag</button>
    </div>
  );
}
