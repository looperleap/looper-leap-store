'use client';

import { useState } from 'react';
import Link from 'next/link';

const initialProduct = {
  name: '',
  slug: '',
  category: 'Baby',
  description: '',
  mrp: '',
  sale_price: '',
  stock_qty: '',
  sizes: '',
  image_url: '',
  is_featured: false
};

export default function Admin() {
  const [password, setPassword] = useState('');
  const [loggedIn, setLoggedIn] = useState(false);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [product, setProduct] = useState(initialProduct);

  function update(e) {
    const { name, value, type, checked } = e.target;

    setProduct((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
      ...(name === 'name' && !current.slug
        ? {
            slug: value
              .toLowerCase()
              .trim()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-|-$/g, '')
          }
        : {})
    }));
  }

  async function saveProduct(e) {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      const response = await fetch('/api/admin/products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': password
        },
        body: JSON.stringify({
          ...product,
          mrp: Number(product.mrp),
          sale_price: Number(product.sale_price),
          stock_qty: Number(product.stock_qty),
          sizes: product.sizes
            .split(',')
            .map((size) => size.trim())
            .filter(Boolean)
        })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Product save failed.');
      }

      setMessage('🎉 Product saved successfully!');
      setProduct(initialProduct);

    } catch (error) {
      setMessage('❌ ' + error.message);
    } finally {
      setLoading(false);
    }
  }

  const inputStyle = {
    width: '100%',
    padding: 14,
    border: '2px solid #dff3ff',
    borderRadius: 12,
    marginTop: 8,
    boxSizing: 'border-box',
    fontSize: 15
  };

  if (!loggedIn) {
    return (
      <main className="kids-store">
        <section style={{
          maxWidth: 420,
          margin: '80px auto',
          padding: 30,
          background: '#eaf7ff',
          borderRadius: 25,
          textAlign: 'center'
        }}>
          <div style={{ fontSize: 65 }}>🐰</div>

          <h1 style={{ color: '#48a8ef' }}>
            LOOPER LEAP
          </h1>

          <h2>Admin Login</h2>

          <form onSubmit={(e) => {
            e.preventDefault();
            if (password.trim()) {
              setLoggedIn(true);
              setMessage('');
            } else {
              setMessage('Enter admin password.');
            }
          }}>
            <input
              type="password"
              placeholder="Admin Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={inputStyle}
              required
            />

            <button
              type="submit"
              className="kids-button"
              style={{ width: '100%', marginTop: 18 }}
            >
              Login →
            </button>
          </form>

          <p>{message}</p>

          <Link href="/">← Back to Website</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="kids-store">
      <div className="kids-announcement">
        🐰 LOOPER LEAP — Admin Dashboard
      </div>

      <header className="kids-header">
        <Link href="/" className="kids-logo">
          🐰 <span className="logo-blue">LOOPER</span>{' '}
          <span className="logo-yellow">LEAP</span>
        </Link>

        <nav className="kids-nav">
          <Link href="/">Website</Link>
          <Link href="/shop">Shop</Link>
        </nav>

        <button
          type="button"
          className="kids-button"
          onClick={() => {
            setLoggedIn(false);
            setPassword('');
          }}
        >
          Logout
        </button>
      </header>

      <section className="section">
        <div style={{ textAlign: 'center', marginBottom: 30 }}>
          <h1 style={{ color: '#48a8ef', fontSize: 38 }}>
            Product Manager 🛍️
          </h1>
          <p className="muted">
            Add new products to your LOOPER LEAP store.
          </p>
        </div>

        <form
          onSubmit={saveProduct}
          style={{
            maxWidth: 700,
            margin: 'auto',
            background: '#fff',
            padding: 25,
            borderRadius: 25,
            boxShadow: '0 5px 25px #0000000a'
          }}
        >
          <h2>✨ Add New Product</h2>

          <label>Product Name</label>
          <input
            name="name"
            value={product.name}
            onChange={update}
            placeholder="Example: Cute Cotton T-Shirt"
            style={inputStyle}
            required
          />

          <label>Product Slug</label>
          <input
            name="slug"
            value={product.slug}
            onChange={update}
            placeholder="cute-cotton-t-shirt"
            style={inputStyle}
            required
          />

          <label>Category</label>
          <select
            name="category"
            value={product.category}
            onChange={update}
            style={inputStyle}
          >
            <option>Baby</option>
            <option>Kids</option>
            <option>Girls</option>
            <option>Boys</option>
          </select>

          <label>Description</label>
          <textarea
            name="description"
            value={product.description}
            onChange={update}
            placeholder="Describe your product..."
            rows={4}
            style={inputStyle}
          />

          <label>Original Price (₹)</label>
          <input
            type="number"
            name="mrp"
            value={product.mrp}
            onChange={update}
            min="0"
            style={inputStyle}
            required
          />

          <label>Sale Price (₹)</label>
          <input
            type="number"
            name="sale_price"
            value={product.sale_price}
            onChange={update}
            min="0"
            style={inputStyle}
            required
          />

          <label>Stock Quantity</label>
          <input
            type="number"
            name="stock_qty"
            value={product.stock_qty}
            onChange={update}
            min="0"
            style={inputStyle}
            required
          />

          <label>Available Sizes</label>
          <input
            name="sizes"
            value={product.sizes}
            onChange={update}
            placeholder="2-3Y, 3-4Y, 4-5Y"
            style={inputStyle}
          />

          <label>Product Image URL</label>
          <input
            type="url"
            name="image_url"
            value={product.image_url}
            onChange={update}
            placeholder="https://example.com/product.jpg"
            style={inputStyle}
          />

          {product.image_url && (
            <img
              src={product.image_url}
              alt="Product preview"
              style={{
                width: 150,
                height: 150,
                objectFit: 'contain',
                marginTop: 15,
                borderRadius: 15,
                background: '#eaf7ff'
              }}
            />
          )}

          <label style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            marginTop: 20
          }}>
            <input
              type="checkbox"
              name="is_featured"
              checked={product.is_featured}
              onChange={update}
            />
            Featured Product ⭐
          </label>

          <button
            type="submit"
            className="kids-button"
            disabled={loading}
            style={{
              width: '100%',
              marginTop: 25,
              border: 0,
              cursor: 'pointer'
            }}
          >
            {loading ? 'Saving Product...' : 'Save Product 🎁'}
          </button>

          {message && (
            <p style={{
              textAlign: 'center',
              fontWeight: 800,
              marginTop: 20
            }}>
              {message}
            </p>
          )}
        </form>
      </section>

      <footer className="kids-footer">
        <div className="footer-logo">
          🐰 <span>LOOPER</span> <strong>LEAP</strong>
        </div>
        <p>Little Style. Big Smile.</p>
      </footer>
    </main>
  );
}
