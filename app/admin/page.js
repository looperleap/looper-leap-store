'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import ProductImageManager from '@/components/admin/ProductImageManager';

const initialProduct = {
  name: '', slug: '', category: 'Baby', description: '',
  mrp: '', sale_price: '', stock_qty: '', sizes: '',
  image_url: '', is_featured: false
};

export default function Admin() {
  const [password, setPassword] = useState('');
  const [loggedIn, setLoggedIn] = useState(false);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [product, setProduct] = useState(initialProduct);
  const [products, setProducts] = useState([]);
  const [inventoryLoading, setInventoryLoading] = useState(false);
  const [stockDrafts, setStockDrafts] = useState({});
  const [categoryDrafts, setCategoryDrafts] = useState({});
  const [newProductImages, setNewProductImages] = useState([]);
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [orderDrafts, setOrderDrafts] = useState({});
  const [trackingDrafts, setTrackingDrafts] = useState({});

  const loadProducts = useCallback(async () => {
    setInventoryLoading(true);
    try {
      const response = await fetch('/api/admin/products', {
        headers: { 'x-admin-password': password },
        cache: 'no-store'
      });
      const result = await response.json();
      if (!response.ok) {
        const diagnostic = result.diagnostic;
        const detail = diagnostic
          ? [
              diagnostic.code && 'Code: ' + diagnostic.code,
              diagnostic.details && 'Details: ' + diagnostic.details,
              diagnostic.hint && 'Hint: ' + diagnostic.hint,
              'Supabase project: ' + (diagnostic.projectRef || 'unknown'),
              'Key type: ' + (diagnostic.keyType || 'unknown')
            ].filter(Boolean).join(' | ')
          : '';
        throw new Error([result.error || 'Could not load products.', detail].filter(Boolean).join(' — '));
      }
      setProducts(result.products || []);
      setStockDrafts(Object.fromEntries((result.products || []).map((item) => [item.slug, String(item.stock_qty ?? 0)])));
      setCategoryDrafts(Object.fromEntries((result.products || []).map((item) => [item.slug, ['Baby', 'Girls', 'Boys', 'Maternity'].includes(item.category) ? item.category : ''])));
    } catch (error) {
      setMessage('❌ ' + error.message);
    } finally {
      setInventoryLoading(false);
    }
  }, [password]);

  useEffect(() => {
    if (loggedIn) loadProducts();
  }, [loggedIn, loadProducts]);

  useEffect(() => { if (loggedIn) loadOrders(); }, [loggedIn, loadOrders]);


  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    try {
      const response = await fetch('/api/admin/orders', { headers: { 'x-admin-password': password }, cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load orders.');
      setOrders(result.orders || []);
      setOrderDrafts(Object.fromEntries((result.orders || []).map((order) => [order.id, order.status || 'Placed'])));
      setTrackingDrafts(Object.fromEntries((result.orders || []).map((order) => [order.id, order.tracking_number || ''])));
    } catch (error) { setMessage('❌ ' + error.message); }
    finally { setOrdersLoading(false); }
  }, [password]);

  async function saveOrderStatus(order) {
    setLoading(true);
    try {
      const response = await fetch('/api/admin/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-admin-password': password },
        body: JSON.stringify({ id: order.id, status: orderDrafts[order.id] || order.status || 'Placed', tracking_number: trackingDrafts[order.id] || '' })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Order update failed.');
      setMessage('✅ Order status updated.');
      await loadOrders();
    } catch (error) { setMessage('❌ ' + error.message); }
    finally { setLoading(false); }
  }

  function update(e) {
    const { name, value, type, checked } = e.target;
    setProduct((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
      ...(name === 'name' && (!current.slug || current.slug === current.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''))
        ? { slug: value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') }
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
        headers: { 'Content-Type': 'application/json', 'x-admin-password': password },
        body: JSON.stringify({
          ...product,
          mrp: Number(product.mrp),
          sale_price: Number(product.sale_price),
          stock_qty: Number(product.stock_qty),
          sizes: product.sizes.split(',').map((size) => size.trim()).filter(Boolean)
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Product save failed.');
      if (newProductImages.length) {
        const imageForm = new FormData();
        imageForm.append('slug', product.slug);
        imageForm.append('replace', 'true');
        newProductImages.forEach((file) => imageForm.append('images', file));
        const imageResponse = await fetch('/api/admin/product-images', {
          method: 'POST',
          headers: { 'x-admin-password': password },
          body: imageForm
        });
        const imageResult = await imageResponse.json();
        if (!imageResponse.ok) throw new Error('Product saved, but image upload failed: ' + (imageResult.error || 'Upload failed'));
      }
      setMessage('🎉 Product saved successfully!');
      setProduct(initialProduct);
      setNewProductImages([]);
      await loadProducts();
    } catch (error) {
      setMessage('❌ ' + error.message);
    } finally {
      setLoading(false);
    }
  }

  async function deleteProduct(item) {
    const confirmed = window.confirm(`Delete ${item.name}? This cannot be undone.`);
    if (!confirmed) return;
    setLoading(true);
    setMessage('');
    try {
      const response = await fetch('/api/admin/products', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', 'x-admin-password': password },
        body: JSON.stringify({ slug: item.slug })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Product delete failed.');
      setMessage('🗑️ Product deleted: ' + item.name);
      await loadProducts();
    } catch (error) {
      setMessage('❌ ' + error.message);
    } finally {
      setLoading(false);
    }
  }

  async function saveStock(item) {
    const quantity = Number(stockDrafts[item.slug]);
    if (!['Baby', 'Girls', 'Boys', 'Maternity'].includes(categoryDrafts[item.slug])) {
      setMessage('❌ Please select Baby, Girls, Boys or Maternity category.');
      return;
    }
    if (!Number.isInteger(quantity) || quantity < 0) {
      setMessage('❌ Stock must be a whole number zero or greater.');
      return;
    }
    setMessage('');
    setLoading(true);
    try {
      const response = await fetch('/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-password': password },
        body: JSON.stringify({
          ...item,
          mrp: Number(item.mrp),
          sale_price: Number(item.sale_price),
          stock_qty: quantity,
          category: categoryDrafts[item.slug],
          sizes: Array.isArray(item.sizes) ? item.sizes : []
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Stock update failed.');
      setMessage('✅ Stock updated for ' + item.name);
      await loadProducts();
    } catch (error) {
      setMessage('❌ ' + error.message);
    } finally {
      setLoading(false);
    }
  }

  const inputStyle = {
    width: '100%', padding: 14, border: '2px solid #dff3ff',
    borderRadius: 12, marginTop: 8, boxSizing: 'border-box', fontSize: 15
  };

  if (!loggedIn) {
    return (
      <main className="kids-store">
        <section style={{ maxWidth: 420, margin: '80px auto', padding: 30, background: '#eaf7ff', borderRadius: 25, textAlign: 'center' }}>
          <div style={{ fontSize: 65 }}>🐰</div>
          <h1 style={{ color: '#48a8ef' }}>LOOPER LEAP</h1>
          <h2>Admin Login</h2>
          <form onSubmit={(e) => { e.preventDefault(); if (password.trim()) { setMessage(''); setLoggedIn(true); } }}>
            <input type="password" placeholder="Admin Password" value={password} onChange={(e) => setPassword(e.target.value)} style={inputStyle} required />
            <button type="submit" className="kids-button" style={{ width: '100%', marginTop: 18 }}>Login →</button>
          </form>
          {message && <p>{message}</p>}
          <Link href="/">← Back to Website</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="kids-store">
      <div className="kids-announcement">🐰 LOOPER LEAP — Admin Dashboard</div>
      <header className="kids-header">
        <Link href="/" className="kids-logo">🐰 <span className="logo-blue">LOOPER</span> <span className="logo-yellow">LEAP</span></Link>
        <nav className="kids-nav"><Link href="/">Website</Link><Link href="/shop">Shop</Link></nav>
        <button type="button" className="kids-button" onClick={() => { setLoggedIn(false); setPassword(''); setProducts([]); }}>Logout</button>
      </header>

      <section className="section">
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <h1 style={{ color: '#48a8ef', fontSize: 38 }}>Admin Dashboard 🛍️</h1>
          <p className="muted">Manage products, prices and live stock for LOOPER LEAP.</p>
        </div>

        {message && <p role="status" style={{ maxWidth: 850, margin: '0 auto 20px', padding: 14, borderRadius: 12, background: '#fff7e5', fontWeight: 800 }}>{message}</p>}


        <div style={{ maxWidth: 1100, margin: '0 auto 35px', background: '#fff', padding: 22, borderRadius: 22, boxShadow: '0 5px 25px #0000000a' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div><h2 style={{ margin: 0 }}>Customer Orders</h2><p className="muted">{orders.length} latest orders</p></div>
            <button type="button" className="kids-button" onClick={loadOrders} disabled={ordersLoading}>{ordersLoading ? 'Loading...' : 'Refresh Orders'}</button>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '12px 0 18px' }}>
            {['Placed','Confirmed','Processing','Packed','Shipped','Delivered','Cancelled'].map((s) => <span key={s} style={{ background: '#eef6fb', borderRadius: 20, padding: '7px 11px', fontSize: 12, fontWeight: 800 }}>{s}: {orders.filter(o => (o.status || 'Placed') === s).length}</span>)}
          </div>
          {ordersLoading ? <p>Loading orders...</p> : orders.length === 0 ? <p>No orders found. New orders will appear here.</p> : (
            <div style={{ display: 'grid', gap: 14 }}>
              {orders.map((order) => (
                <article key={order.id} style={{ border: '1px solid #e4eef5', borderRadius: 15, padding: 15, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                    <div><strong>Order #{String(order.id).slice(0, 8).toUpperCase()}</strong><div className="muted">{order.created_at ? new Date(order.created_at).toLocaleString('en-IN') : ''}</div></div>
                    <strong style={{ color: '#239b70' }}>₹{Number(order.total_amount || 0).toLocaleString('en-IN')}</strong>
                  </div>
                  <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))', gap: 10 }}>
                    <div><b>{order.customer_name || 'Customer'}</b><div className="muted">{order.phone || ''} · {order.email || 'No email'}</div></div>
                    <div className="muted">{[order.address, order.city, order.state, order.pincode].filter(Boolean).join(', ')}</div>
                    <div><b>{order.payment_method || 'COD'}</b><div className="muted">{Array.isArray(order.items) ? order.items.length : 0} item line(s)</div></div>
                  </div>
                  <div style={{ marginTop: 10, padding: 10, background: '#f8fafc', borderRadius: 10 }}>
                    {Array.isArray(order.items) ? order.items.map((item, i) => <div key={item.id || item.key || i} className="muted" style={{ padding: '3px 0' }}>{item.name || item.title || 'Product'} · Size: {item.size || '—'} · Qty: {item.quantity || item.qty || 1} · ₹{Number(item.sale_price || item.price || 0).toLocaleString('en-IN')}</div>) : <span className="muted">Order item details unavailable.</span>}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'minmax(150px,1fr) minmax(150px,1fr) auto', gap: 9, alignItems: 'end', marginTop: 12 }}>
                    <label style={{ fontSize: 12, fontWeight: 800 }}>Order Status
                      <select value={orderDrafts[order.id] || order.status || 'Placed'} onChange={(e) => setOrderDrafts(current => ({ ...current, [order.id]: e.target.value }))} style={{ ...inputStyle, padding: 9, marginTop: 4 }}>
                        {['Placed','Confirmed','Processing','Packed','Shipped','Delivered','Cancelled'].map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </label>
                    <label style={{ fontSize: 12, fontWeight: 800 }}>Tracking Number
                      <input value={trackingDrafts[order.id] || ''} onChange={(e) => setTrackingDrafts(current => ({ ...current, [order.id]: e.target.value }))} placeholder="Optional" style={{ ...inputStyle, padding: 9, marginTop: 4 }} />
                    </label>
                    <button type="button" className="kids-button" disabled={loading} onClick={() => saveOrderStatus(order)}>Update</button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <div style={{ maxWidth: 950, margin: '0 auto 35px', background: '#fff', padding: 22, borderRadius: 22, boxShadow: '0 5px 25px #0000000a' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div><h2 style={{ margin: 0 }}>📦 Product & Stock Inventory</h2><p className="muted">{products.length} products in database</p></div>
            <button type="button" className="kids-button" onClick={loadProducts} disabled={inventoryLoading}>{inventoryLoading ? 'Loading...' : '↻ Refresh'}</button>
          </div>
          {inventoryLoading ? <p>Loading products...</p> : products.length === 0 ? <p>No products found yet. Add your first product below.</p> : (
            <div style={{ display: 'grid', gap: 12 }}>
              {products.map((item) => (
                <div key={item.id || item.slug} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto auto auto', alignItems: 'center', gap: 12, padding: 14, border: '1px solid #e4eef5', borderRadius: 15 }}>
                  <div style={{ minWidth: 0 }}>
                    <strong>{item.name}</strong>
                    <div className="muted">₹{item.sale_price} {item.is_active === false ? '· Inactive' : ''}</div>
                    <label style={{ display: 'block', marginTop: 8, fontSize: 12, fontWeight: 800 }}>Category
                      <select value={categoryDrafts[item.slug] ?? ''} onChange={(e) => setCategoryDrafts((current) => ({ ...current, [item.slug]: e.target.value }))} style={{ ...inputStyle, maxWidth: 190, padding: 8, marginTop: 4 }}>
                        <option value="">Select category</option><option value="Baby">Baby</option><option value="Girls">Girls</option><option value="Boys">Boys</option><option value="Maternity">Maternity</option>
                      </select>
                    </label>
                  </div>
                  <label style={{ fontSize: 12, fontWeight: 800 }}>Stock
                    <input aria-label={'Stock quantity for ' + item.name} type="number" min="0" step="1" value={stockDrafts[item.slug] ?? ''} onChange={(e) => setStockDrafts((current) => ({ ...current, [item.slug]: e.target.value }))} style={{ ...inputStyle, width: 92, marginTop: 4, padding: 9 }} />
                  </label>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button type="button" className="kids-button" disabled={loading} onClick={() => saveStock(item)}>Save</button>
                    <button type="button" className="kids-button" disabled={loading} onClick={() => deleteProduct(item)} style={{ background: '#b42318', color: '#fff' }}>Delete</button>
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <ProductImageManager
                      slug={item.slug}
                      password={password}
                      initialImages={item.image_urls?.length ? item.image_urls : (item.image_url ? [item.image_url] : [])}
                      onUploaded={loadProducts}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={saveProduct} style={{ maxWidth: 700, margin: 'auto', background: '#fff', padding: 25, borderRadius: 25, boxShadow: '0 5px 25px #0000000a' }}>
          <h2>✨ Add New Product</h2>
          <label>Product Name</label>
          <input name="name" value={product.name} onChange={update} placeholder="Example: Cute Cotton T-Shirt" style={inputStyle} required />
          <label>Product Slug</label>
          <input name="slug" value={product.slug} onChange={update} placeholder="cute-cotton-t-shirt" style={inputStyle} required />
          <label>Category</label>
          <select name="category" value={product.category} onChange={update} style={inputStyle}>
            <option value="Baby">Baby</option><option value="Girls">Girls</option><option value="Boys">Boys</option><option value="Maternity">Maternity</option>
          </select>
          <label>Description</label>
          <textarea name="description" value={product.description} onChange={update} placeholder="Describe your product..." rows={4} style={inputStyle} />
          <label>Original Price (₹)</label>
          <input type="number" name="mrp" value={product.mrp} onChange={update} min="0" step="0.01" style={inputStyle} required />
          <label>Sale Price (₹)</label>
          <input type="number" name="sale_price" value={product.sale_price} onChange={update} min="0" step="0.01" style={inputStyle} required />
          <label>Stock Quantity</label>
          <input type="number" name="stock_qty" value={product.stock_qty} onChange={update} min="0" step="1" style={inputStyle} required />
          <label>Available Sizes (comma separated)</label>
          <input name="sizes" value={product.sizes} onChange={update} placeholder="0-3M, 3-6M, 6-9M" style={inputStyle} />
          <label>Product Images (Maximum 8)</label>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={(e) => {
              const selected = Array.from(e.target.files || []);
              if (selected.length > 8) {
                setMessage('❌ ஒரு Product-க்கு அதிகபட்சம் 8 images மட்டுமே.');
                e.target.value = '';
                setNewProductImages([]);
                return;
              }
              setNewProductImages(selected);
              setMessage('');
            }}
            style={inputStyle}
          />
          <p className="muted" style={{ fontSize: 12 }}>JPG, PNG, WebP · Maximum 8 MB per image. First image becomes the main product image.</p>
          {newProductImages.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 8, marginTop: 12 }}>
              {newProductImages.map((file, index) => (
                <div key={file.name + index}>
                  <img src={URL.createObjectURL(file)} alt={file.name} style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 8 }} />
                  <small>{index === 0 ? 'Main image' : 'Image ' + (index + 1)}</small>
                </div>
              ))}
            </div>
          )}
          <label>Or use one existing Image URL</label>
          <input type="url" name="image_url" value={product.image_url} onChange={update} placeholder="https://example.com/product.jpg" style={inputStyle} />
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 20 }}>
            <input type="checkbox" name="is_featured" checked={product.is_featured} onChange={update} /> Featured Product ⭐
          </label>
          <button type="submit" className="kids-button" disabled={loading} style={{ width: '100%', marginTop: 25, border: 0, cursor: 'pointer' }}>{loading ? 'Saving Product...' : 'Save Product 🎁'}</button>
        </form>
      </section>
      <footer className="kids-footer"><div className="footer-logo">🐰 <span>LOOPER</span> <strong>LEAP</strong></div><p>Little Style. Big Smile.</p></footer>
    </main>
  );
}
