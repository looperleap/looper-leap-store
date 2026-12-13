'use client';

import { useState } from 'react';

export default function ProductPurchase({ product }) {
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState('');

  const sizes = Array.isArray(product.sizes) ? product.sizes : [];
  const stock = Number(product.stock_qty || 0);

  function addToCart() {
    setMessage('');

    if (stock <= 0) {
      setMessage('Sorry, this product is out of stock.');
      return;
    }

    if (sizes.length > 0 && !selectedSize) {
      setMessage('Please select a size.');
      return;
    }

    if (quantity < 1 || quantity > stock) {
      setMessage(`Only ${stock} items are available.`);
      return;
    }

    let cart = [];

    try {
      cart = JSON.parse(localStorage.getItem('looper-cart') || '[]');
      if (!Array.isArray(cart)) cart = [];
    } catch {
      cart = [];
    }

    const item = {
      id: product.id,
      slug: product.slug,
      name: product.name,
      sale_price: Number(product.sale_price || product.mrp || 0),
      mrp: Number(product.mrp || 0),
      image_url: product.image_url || '',
      size: selectedSize,
      quantity
    };

    const existingIndex = cart.findIndex(
      (p) => p.id === item.id && p.size === item.size
    );

    if (existingIndex >= 0) {
      const newQuantity = Number(cart[existingIndex].quantity) + quantity;

      if (newQuantity > stock) {
        setMessage(`Only ${stock} items are available.`);
        return;
      }

      cart[existingIndex].quantity = newQuantity;
    } else {
      cart.push(item);
    }

    localStorage.setItem('looper-cart', JSON.stringify(cart));
    setMessage('Added to cart successfully! 🛍️');
  }

  return (
    <div style={{ marginTop: 20 }}>
      {sizes.length > 0 && (
        <div style={{ marginBottom: 18 }}>
          <h3>Select Size</h3>

          <div style={{
            display: 'flex',
            gap: 10,
            flexWrap: 'wrap',
            marginTop: 10
          }}>
            {sizes.map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => setSelectedSize(size)}
                style={{
                  padding: '10px 16px',
                  borderRadius: 20,
                  border: selectedSize === size
                    ? '2px solid #239b70'
                    : '1px solid #ccc',
                  background: selectedSize === size ? '#dff8ed' : '#eaf7ff',
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                {size}
              </button>
            ))}
          </div>
        </div>
      )}

      <div style={{ marginBottom: 18 }}>
        <label htmlFor="product-quantity">
          <strong>Quantity: </strong>
        </label>

        <input
          id="product-quantity"
          type="number"
          min="1"
          max={stock}
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
          style={{
            width: 70,
            padding: 9,
            marginLeft: 8,
            borderRadius: 8,
            border: '1px solid #ccc'
          }}
        />
      </div>

      <button
        type="button"
        onClick={addToCart}
        disabled={stock <= 0}
        className="kids-button"
        style={{
          border: 0,
          cursor: stock > 0 ? 'pointer' : 'not-allowed',
          opacity: stock > 0 ? 1 : 0.5
        }}
      >
        Add to Cart 🛍️
      </button>

      {message && (
        <p style={{
          marginTop: 12,
          color: message.startsWith('Added') ? '#239b70' : '#d9534f',
          fontWeight: 700
        }}>
          {message}
        </p>
      )}
    </div>
  );
}
