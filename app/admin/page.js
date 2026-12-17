'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import ProductImageManager from '@/components/admin/ProductImageManager';
import BrandWordmark from '@/components/BrandWordmark';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

const CATEGORIES = ['Baby', 'Boys', 'Girls', 'Nightwear', 'Maternity'];
const STATUSES = ['Placed', 'Confirmed', 'Processing', 'Packed', 'Shipped', 'Delivered', 'Cancelled'];
const NEXT_ORDER_STATUSES = { Placed: ['Placed', 'Confirmed', 'Cancelled'], Confirmed: ['Confirmed', 'Processing', 'Cancelled'], Processing: ['Processing', 'Packed'], Packed: ['Packed', 'Shipped'], Shipped: ['Shipped', 'Delivered'], Delivered: ['Delivered'], Cancelled: ['Cancelled'] };
const NAV = [
  ['Overview', '▦'], ['Orders', '▤'], ['Products', '◇'], ['Inventory', '▥'],
  ['Categories', '▧'], ['Customers', '♙'], ['Payments', '₹'], ['Shipping', '➜'], ['Marketing', '✉'], ['Analytics', '▥'], ['Reports', '▤']
];
const EMPTY_PRODUCT = {
  name: '', slug: '', category: 'Baby', description: '', fabric_details: '', care_instructions: '', mrp: '',
  sale_price: '', price_ae_mrp: '', price_ae_sale: '', price_sa_mrp: '', price_sa_sale: '', available_ae: false, available_sa: false, stock_qty: '', sizes: '', size_stock: '', image_url: '', is_featured: false
};
const panel = { background: '#fff', border: '1px solid #e8edf3', borderRadius: 18, padding: 20, boxShadow: '0 8px 28px #12233b08' };
const field = { width: '100%', padding: '11px 12px', border: '1px solid #d9e2ec', borderRadius: 10, marginTop: 6, boxSizing: 'border-box', fontSize: 14, background: '#fff' };
const primary = { border: 0, borderRadius: 10, background: '#08b8e8', color: '#052b3a', fontWeight: 800, padding: '10px 14px', cursor: 'pointer' };
const muted = { color: '#718096', fontSize: 13 };

function money(value) {
  return '₹' + Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

export default function Admin() {
  const [email, setEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loggedIn, setLoggedIn] = useState(false);
  const [active, setActive] = useState('Overview');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [registeredCustomers, setRegisteredCustomers] = useState([]);
  const [customerLoading, setCustomerLoading] = useState(false);
  const [productLoading, setProductLoading] = useState(false);
  const [orderLoading, setOrderLoading] = useState(false);
  const [stockDrafts, setStockDrafts] = useState({});
  const [sizeStockDrafts, setSizeStockDrafts] = useState({});
  const [categoryDrafts, setCategoryDrafts] = useState({});
  const [orderDrafts, setOrderDrafts] = useState({});
  const [trackingDrafts, setTrackingDrafts] = useState({});
  const [carrierDrafts, setCarrierDrafts] = useState({});
  const [trackingUrlDrafts, setTrackingUrlDrafts] = useState({});
  const [deliveryDateDrafts, setDeliveryDateDrafts] = useState({});
  const [newProduct, setNewProduct] = useState(EMPTY_PRODUCT);
  const [newImages, setNewImages] = useState([]);
  const [editingSlug, setEditingSlug] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  useEffect(() => {
    let active = true;
    getSupabaseBrowserClient().auth.getSession().then(({ data, error }) => {
      if (active && !error && data?.session) setLoggedIn(true);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const loadProducts = useCallback(async () => {
    setProductLoading(true);
    try {
      const response = await fetch('/api/admin/products', { headers: { Authorization: `Bearer ${(await getSupabaseBrowserClient().auth.getSession()).data.session.access_token}` }, cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load products.');
      const rows = result.products || [];
      setProducts(rows);
      setStockDrafts(Object.fromEntries(rows.map(p => [p.slug, String(p.stock_qty ?? 0)])));
      setSizeStockDrafts(Object.fromEntries(rows.map(p => [p.slug, p.stock_by_size && typeof p.stock_by_size === 'object' ? { ...p.stock_by_size } : Object.fromEntries((Array.isArray(p.sizes) ? p.sizes : []).map(size => [size, '']))])));
      setCategoryDrafts(Object.fromEntries(rows.map(p => [p.slug, CATEGORIES.includes(p.category) ? p.category : 'Baby'])));
    } catch (error) { setMessage('❌ ' + error.message); }
    finally { setProductLoading(false); }
  }, []);

  const loadOrders = useCallback(async () => {
    setOrderLoading(true);
    try {
      const response = await fetch('/api/admin/orders', { headers: { Authorization: `Bearer ${(await getSupabaseBrowserClient().auth.getSession()).data.session.access_token}` }, cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load orders.');
      const rows = result.orders || [];
      setOrders(rows);
      setOrderDrafts(Object.fromEntries(rows.map(o => [o.id, o.status || 'Placed'])));
      setTrackingDrafts(Object.fromEntries(rows.map(o => [o.id, o.tracking_number || ''])));
      setCarrierDrafts(Object.fromEntries(rows.map(o => [o.id, o.carrier_name || ''])));
      setTrackingUrlDrafts(Object.fromEntries(rows.map(o => [o.id, o.tracking_url || ''])));
      setDeliveryDateDrafts(Object.fromEntries(rows.map(o => [o.id, o.estimated_delivery || ''])));
    } catch (error) { setMessage('❌ ' + error.message); }
    finally { setOrderLoading(false); }
  }, []);

  const loadCustomers = useCallback(async () => {
    setCustomerLoading(true);
    try {
      const response = await fetch('/api/admin/customers', { headers: { Authorization: `Bearer ${(await getSupabaseBrowserClient().auth.getSession()).data.session.access_token}` }, cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load customers.');
      setRegisteredCustomers(result.customers || []);
    } catch (error) { setMessage('❌ ' + error.message); }
    finally { setCustomerLoading(false); }
  }, []);

  useEffect(() => {
    if (loggedIn) {
      loadProducts();
      loadOrders();
      loadCustomers();
    }
  }, [loggedIn, loadProducts, loadOrders, loadCustomers]);

  const totalSales = orders.filter(o => o.status !== 'Cancelled').reduce((sum, o) => sum + Number(o.total_amount || 0), 0);
  const lowStock = products.filter(p => Number(p.stock_qty || 0) <= 5);
  const filteredProducts = products.filter(p => categoryFilter === 'All' || p.category === categoryFilter);

  async function saveOrder(order) {
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/admin/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${(await getSupabaseBrowserClient().auth.getSession()).data.session.access_token}` },
        body: JSON.stringify({ id: order.id, status: orderDrafts[order.id] || order.status || 'Placed', tracking_number: trackingDrafts[order.id] || '', carrier_name: carrierDrafts[order.id] || '', tracking_url: trackingUrlDrafts[order.id] || '', estimated_delivery: deliveryDateDrafts[order.id] || '' })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Order update failed.');
      setMessage('✅ Order updated.');
      await loadOrders();
    } catch (error) { setMessage('❌ ' + error.message); }
    finally { setBusy(false); }
  }

  async function saveStock(product) {
    const qty = Number(stockDrafts[product.slug]);
    if (!Number.isInteger(qty) || qty < 0) { setMessage('❌ Stock must be a whole number 0 or greater.'); return; }
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${(await getSupabaseBrowserClient().auth.getSession()).data.session.access_token}` },
        body: JSON.stringify({ ...product, mrp: Number(product.mrp), sale_price: Number(product.sale_price), stock_qty: qty, category: categoryDrafts[product.slug] || product.category, sizes: Array.isArray(product.sizes) ? product.sizes : [], ...(product.stock_by_size ? { stock_by_size: sizeStockDrafts[product.slug] || product.stock_by_size } : {}) })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Stock update failed.');
      setMessage('✅ ' + product.name + ' updated.');
      await loadProducts();
    } catch (error) { setMessage('❌ ' + error.message); }
    finally { setBusy(false); }
  }

  async function saveTotalStock(product) {
    const qty = Number(stockDrafts[product.slug]);
    if (!Number.isInteger(qty) || qty < 0) {
      setMessage('❌ Stock must be a whole number 0 or greater.');
      return;
    }
    await saveStock({ ...product, stock_by_size: null, stock_qty: qty });
  }

  async function toggleProductActive(product) {
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${(await getSupabaseBrowserClient().auth.getSession()).data.session.access_token}` },
        body: JSON.stringify({
          ...product,
          mrp: Number(product.mrp),
          sale_price: Number(product.sale_price),
          stock_qty: Number(product.stock_qty || 0),
          sizes: Array.isArray(product.sizes) ? product.sizes : [],
          is_active: product.is_active === false
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Product status update failed.');
      setMessage(product.is_active === false ? '✅ Product is now active.' : '✅ Product is now hidden from the storefront.');
      await loadProducts();
    } catch (error) { setMessage('❌ ' + error.message); }
    finally { setBusy(false); }
  }

  async function setCategoryCover(product) {
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${(await getSupabaseBrowserClient().auth.getSession()).data.session.access_token}` },
        body: JSON.stringify({ ...product, mrp: Number(product.mrp), sale_price: Number(product.sale_price), stock_qty: Number(product.stock_qty || 0), sizes: Array.isArray(product.sizes) ? product.sizes : [], is_featured: true })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not set category cover.');
      setMessage('✅ ' + product.name + ' is now the ' + product.category + ' category cover.');
      await loadProducts();
    } catch (error) { setMessage('❌ ' + error.message); }
    finally { setBusy(false); }
  }

  async function deleteProduct(product) {
    if (!window.confirm('Delete ' + product.name + '? This cannot be undone.')) return;
    setBusy(true);
    try {
      const response = await fetch('/api/admin/products', { method: 'DELETE', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${(await getSupabaseBrowserClient().auth.getSession()).data.session.access_token}` }, body: JSON.stringify({ slug: product.slug }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Delete failed.');
      setMessage('🗑️ Product deleted.');
      await loadProducts();
    } catch (error) { setMessage('❌ ' + error.message); }
    finally { setBusy(false); }
  }

  function editProduct(product) {
    const pricing = product.country_pricing || {};
    setEditingSlug(product.slug);
    setNewImages([]);
    setNewProduct({
      ...EMPTY_PRODUCT,
      name: product.name || '',
      slug: product.slug || '',
      category: product.category || 'Baby',
      description: product.description || '',
      fabric_details: product.fabric_details || '',
      care_instructions: product.care_instructions || '',
      mrp: String(product.mrp ?? ''),
      sale_price: String(product.sale_price ?? ''),
      price_ae_mrp: String(pricing.AE?.mrp ?? ''),
      price_ae_sale: String(pricing.AE?.sale_price ?? ''),
      price_sa_mrp: String(pricing.SA?.mrp ?? ''),
      price_sa_sale: String(pricing.SA?.sale_price ?? ''),
      available_ae: pricing.AE?.enabled === true,
      available_sa: pricing.SA?.enabled === true,
      stock_qty: String(product.stock_qty ?? 0),
      sizes: Array.isArray(product.sizes) ? product.sizes.join(', ') : '',
      size_stock: product.stock_by_size && typeof product.stock_by_size === 'object'
        ? Object.entries(product.stock_by_size).map(([size, qty]) => size + ':' + qty).join(', ')
        : '',
      image_url: product.image_url || '',
      is_featured: product.is_featured === true
    });
    setActive('Products');
    setMessage('Editing ' + product.name + '. Save changes when ready.');
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelProductEdit() {
    setEditingSlug('');
    setNewProduct(EMPTY_PRODUCT);
    setNewImages([]);
    setMessage('Product editing cancelled.');
  }

  async function addProduct(event) {
    event.preventDefault(); setBusy(true); setMessage('');
    const slug = newProduct.slug.trim();
    const priceChecks = [
      ['India', newProduct.mrp, newProduct.sale_price, true],
      ['UAE', newProduct.price_ae_mrp, newProduct.price_ae_sale, newProduct.available_ae],
      ['Saudi Arabia', newProduct.price_sa_mrp, newProduct.price_sa_sale, newProduct.available_sa]
    ];
    for (const [market, mrp, sale, enabled] of priceChecks) {
      if (!enabled) continue;
      const listPrice = Number(mrp), sellingPrice = Number(sale);
      if (!Number.isFinite(listPrice) || !Number.isFinite(sellingPrice) || listPrice <= 0 || sellingPrice <= 0 || sellingPrice > listPrice) {
        setMessage('❌ ' + market + ': enter valid MRP and sale price; sale price must not exceed MRP.');
        setBusy(false);
        return;
      }
    }
    try {
      const response = await fetch('/api/admin/products', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${(await getSupabaseBrowserClient().auth.getSession()).data.session.access_token}` },
        body: JSON.stringify({ ...newProduct, slug, mrp: Number(newProduct.mrp), sale_price: Number(newProduct.sale_price), country_pricing: { IN: { mrp: Number(newProduct.mrp), sale_price: Number(newProduct.sale_price), enabled: true }, AE: { mrp: Number(newProduct.price_ae_mrp || 0), sale_price: Number(newProduct.price_ae_sale || 0), enabled: newProduct.available_ae }, SA: { mrp: Number(newProduct.price_sa_mrp || 0), sale_price: Number(newProduct.price_sa_sale || 0), enabled: newProduct.available_sa } }, stock_qty: Number(newProduct.stock_qty), sizes: newProduct.sizes.split(',').map(s => s.trim()).filter(Boolean), ...(newProduct.size_stock.trim() ? { stock_by_size: Object.fromEntries(newProduct.size_stock.split(',').map(pair => pair.trim()).filter(Boolean).map(pair => { const [size, qty] = pair.split(':'); return [size.trim(), Number(qty)]; })) } : {}) })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Product save failed.');
      if (newImages.length) {
        const form = new FormData(); form.append('slug', slug); form.append('replace', editingSlug ? 'false' : 'true');
        newImages.forEach(file => form.append('images', file));
        const imageResponse = await fetch('/api/admin/product-images', { method: 'POST', headers: { Authorization: `Bearer ${(await getSupabaseBrowserClient().auth.getSession()).data.session.access_token}` }, body: form });
        const imageResult = await imageResponse.json();
        if (!imageResponse.ok) throw new Error('Product saved, image upload failed: ' + (imageResult.error || 'Upload failed'));
      }
      const wasEditing = Boolean(editingSlug);
      setNewProduct(EMPTY_PRODUCT); setNewImages([]); setEditingSlug(''); setMessage(wasEditing ? '✅ Product changes saved.' : '✅ Product created.'); await loadProducts();
    } catch (error) { setMessage('❌ ' + error.message); }
    finally { setBusy(false); }
  }

  async function signInAdmin(event) {
    event.preventDefault(); setMessage('');
    try {
      const { data, error } = await getSupabaseBrowserClient().auth.signInWithPassword({ email: email.trim(), password: loginPassword });
      if (error || !data.session) throw new Error(error?.message || 'Admin sign-in failed.');
      setLoggedIn(true); setLoginPassword('');
    } catch (error) { setMessage('❌ ' + error.message); }
  }

  async function signOutAdmin() {
    await getSupabaseBrowserClient().auth.signOut();
    setLoggedIn(false); setEmail(''); setLoginPassword(''); setProducts([]); setOrders([]); setRegisteredCustomers([]);
  }

  function updateNewProduct(event) {
    const { name, value, type, checked } = event.target;
    setNewProduct(current => ({ ...current, [name]: type === 'checkbox' ? checked : value,
      ...(name === 'name' ? { slug: value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') } : {}) }));
  }

  if (!loggedIn) return (
    <main className="kids-store" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20, background: '#f4f8fc' }}>
      <form onSubmit={signInAdmin} style={{ ...panel, width: 'min(100%,390px)', textAlign: 'center', padding: 30 }}>
        <div className="ll-admin-brand"><BrandWordmark /></div>
        <h2 style={{ marginBottom: 6 }}>Admin Sign In</h2><p style={muted}>Store management portal</p>
        <input type="email" placeholder="Admin email" value={email} onChange={e => setEmail(e.target.value)} style={field} autoComplete="username" required />
        <input type="password" placeholder="Admin password" value={loginPassword} onChange={e => setLoginPassword(e.target.value)} style={field} autoComplete="current-password" required />
        <button type="submit" style={{ ...primary, width: '100%', marginTop: 14 }}>Sign in</button>
        {message && <p>{message}</p>}<p style={{ marginTop: 18 }}><Link href="/">← Back to store</Link></p>
      </form>
    </main>
  );

  const heading = {
    Overview: ['Overview', 'Your store performance at a glance.'],
    Orders: ['Orders', 'Review customer purchases and update order progress.'],
    Products: ['Products', 'Create products and manage product images.'],
    Inventory: ['Inventory', 'Monitor stock levels and update quantities.'],
    Categories: ['Categories', 'View product counts by your store categories.'],
    Customers: ['Customers', 'All registered customer accounts and contact details.'],
    Payments: ['Payments', 'Payment methods and recorded order values.'],
    Marketing: ['Marketing', 'Coupons, newsletter subscriptions and customer retention.'],
    Analytics: ['Analytics', 'Sales trends, order performance, customer and catalogue metrics.'],
    Shipping: ['Shipping', 'Shipment progress and tracking references.'],
    Reports: ['Reports', 'Sales and order summaries from recorded orders.']
  }[active];

  const card = (label, value, note) => <div key={label} style={{ ...panel, padding: 18 }}><div style={muted}>{label}</div><div style={{ fontSize: 27, fontWeight: 900, margin: '7px 0' }}>{value}</div><div style={muted}>{note}</div></div>;

  return (
    <main className="kids-store" style={{ minHeight: '100vh', background: '#f4f7fb', color: '#172536' }}>
      <header style={{ background: '#fff', borderBottom: '1px solid #e5ebf2', padding: '13px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div className="ll-admin-brand ll-admin-brand-header"><BrandWordmark /><span className="ll-admin-brand-caption">STORE MANAGEMENT</span><div aria-label="Store markets" style={{ display: 'flex', alignItems: 'center', gap: 10, marginLeft: 14, fontSize: 13, fontWeight: 800, color: '#526174', flexWrap: 'wrap' }}><span>🇮🇳 India</span><span>🇸🇦 Saudi Arabia</span><span>🇦🇪 UAE</span></div></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Link href="/" style={{ ...muted, textDecoration: 'none' }}>View Store ↗</Link><button onClick={signOutAdmin} style={{ ...primary, background: '#172536', color: '#fff' }}>Logout</button></div>
      </header>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,220px) minmax(0,1fr)', minHeight: 'calc(100vh - 68px)' }}>
        <aside style={{ background: '#fff', borderRight: '1px solid #e5ebf2', padding: 14 }}>
          <div style={{ ...muted, fontWeight: 800, padding: '8px 10px 12px', letterSpacing: 1 }}>MANAGEMENT</div>
          <nav style={{ display: 'grid', gap: 5 }}>
            {NAV.map(([label, symbol]) => <button key={label} onClick={() => { setActive(label); setMessage(''); }} style={{ border: 0, textAlign: 'left', padding: '12px 11px', borderRadius: 10, cursor: 'pointer', fontWeight: active === label ? 850 : 600, background: active === label ? '#e5f8fe' : 'transparent', color: active === label ? '#007da3' : '#526174' }}>{symbol}　{label}</button>)}
          </nav>
          <div style={{ ...panel, padding: 12, marginTop: 24, background: '#f8fbfd' }}><div style={{ fontWeight: 800, fontSize: 12 }}>LOOPER LEAP</div><div style={muted}>Admin workspace</div></div>
        </aside>
        <section style={{ padding: '24px clamp(14px,3vw,32px)', minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14, alignItems: 'flex-start', flexWrap: 'wrap', marginBottom: 20 }}>
            <div><h1 style={{ margin: 0, fontSize: 29 }}>{heading[0]}</h1><p style={{ ...muted, marginTop: 5 }}>{heading[1]}</p></div>
            <button onClick={() => { loadProducts(); loadOrders(); loadCustomers(); }} style={primary} disabled={productLoading || orderLoading}>↻ Refresh data</button>
          </div>
          {message && <div role="status" style={{ ...panel, marginBottom: 16, padding: 12, background: '#fff9e8', borderColor: '#f4df9a', fontWeight: 700 }}>{message}</div>}

          {active === 'Overview' && <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(155px,1fr))', gap: 12, marginBottom: 18 }}>
              {card('Total orders', orders.length, 'Orders recorded')}
              {card('Sales value', money(totalSales), 'Excludes cancelled orders')}
              {card('Products', products.length, 'Products in catalogue')}
              {card('Low stock', lowStock.length, '5 units or fewer')}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 14 }}>
              <div style={panel}><h3 style={{ marginTop: 0 }}>Recent orders</h3>{orders.slice(0, 6).map(o => <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, borderTop: '1px solid #edf1f5', padding: '11px 0' }}><div><b>#{String(o.id).slice(0, 8).toUpperCase()}</b><div style={muted}>{o.customer_name} · {o.status || 'Placed'}</div></div><b>{money(o.total_amount)}</b></div>)}{!orders.length && <p style={muted}>No orders recorded yet.</p>}<button style={primary} onClick={() => setActive('Orders')}>Manage orders →</button></div>
              <div style={panel}><h3 style={{ marginTop: 0 }}>Stock alerts</h3>{lowStock.slice(0, 8).map(p => <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderTop: '1px solid #edf1f5' }}><span>{p.name}</span><b style={{ color: '#c05621' }}>{p.stock_qty} left</b></div>)}{!lowStock.length && <p style={muted}>No low-stock products.</p>}<button style={primary} onClick={() => setActive('Inventory')}>Open inventory →</button></div>
            </div>
          </>}

          {active === 'Orders' && <div style={{ display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>{STATUSES.map(s => <span key={s} style={{ ...muted, background: '#fff', border: '1px solid #e4eaf0', padding: '7px 10px', borderRadius: 20 }}>{s}: <b>{orders.filter(o => (o.status || 'Placed') === s).length}</b></span>)}</div>
            {orderLoading ? <p>Loading orders…</p> : orders.map(order => <article key={order.id} style={panel}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}><div><b>Order #{String(order.id).slice(0, 8).toUpperCase()}</b><div style={muted}>{order.created_at ? new Date(order.created_at).toLocaleString('en-IN') : ''}</div></div><strong style={{ fontSize: 19 }}>{money(order.total_amount)}</strong></div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 12, marginTop: 13 }}><div><b>{order.customer_name}</b><div style={muted}>{order.phone} · {order.email || 'No email'}</div></div><div style={muted}>{[order.address, order.city, order.state, order.pincode].filter(Boolean).join(', ')}</div><div><b>{order.payment_method || 'COD'}</b><div style={muted}>{Array.isArray(order.items) ? order.items.length : 0} item line(s)</div></div></div>
              <div style={{ background: '#f7f9fc', padding: 10, borderRadius: 10, marginTop: 12 }}>{Array.isArray(order.items) ? order.items.map((item, i) => <div key={item.id || item.key || i} style={muted}>{item.name || item.title || 'Product'} · {item.size || '—'} · Qty {item.quantity || item.qty || 1} · {money(item.sale_price || item.price)}</div>) : <span style={muted}>Items not available</span>}</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(155px,1fr))', gap: 9, marginTop: 12 }}><label style={muted}>Status<select value={orderDrafts[order.id] || order.status || 'Placed'} onChange={e => setOrderDrafts(c => ({ ...c, [order.id]: e.target.value }))} style={field}>{(NEXT_ORDER_STATUSES[order.status || 'Placed'] || [order.status || 'Placed']).map(s => <option key={s}>{s}</option>)}</select></label><label style={muted}>Courier name<input value={carrierDrafts[order.id] || ''} onChange={e => setCarrierDrafts(c => ({ ...c, [order.id]: e.target.value }))} style={field} placeholder="e.g. DTDC / Delhivery" /></label><label style={muted}>Tracking number<input value={trackingDrafts[order.id] || ''} onChange={e => setTrackingDrafts(c => ({ ...c, [order.id]: e.target.value }))} style={field} placeholder="Courier tracking reference" /></label><label style={muted}>Tracking URL<input type="url" value={trackingUrlDrafts[order.id] || ''} onChange={e => setTrackingUrlDrafts(c => ({ ...c, [order.id]: e.target.value }))} style={field} placeholder="https://courier-tracking-link" /></label><label style={muted}>Estimated delivery<input type="date" value={deliveryDateDrafts[order.id] || ''} onChange={e => setDeliveryDateDrafts(c => ({ ...c, [order.id]: e.target.value }))} style={field} /></label><button onClick={() => saveOrder(order)} disabled={busy} style={{ ...primary, alignSelf: 'end' }}>Save order & shipping</button></div>
            </article>)}
            {!orderLoading && !orders.length && <div style={panel}>No orders found yet.</div>}
          </div>}

          {active === 'Products' && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 14, alignItems: 'start' }}>
            <form onSubmit={addProduct} style={panel}><h3 style={{ marginTop: 0 }}>{editingSlug ? 'Edit product' : 'Add product'}</h3>
              <label style={muted}>Product name<input name="name" value={newProduct.name} onChange={updateNewProduct} style={field} required /></label>
              <label style={muted}>Product slug<input name="slug" value={newProduct.slug} onChange={updateNewProduct} style={field} required disabled={Boolean(editingSlug)} /></label>
              <label style={muted}>Category<select name="category" value={newProduct.category} onChange={updateNewProduct} style={field}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></label>
              <label style={muted}>Description<textarea name="description" value={newProduct.description} onChange={updateNewProduct} rows={3} style={field} /></label>
              <label style={muted}>Fabric & feel<textarea name="fabric_details" value={newProduct.fabric_details} onChange={updateNewProduct} rows={2} style={field} placeholder="Example: Premium combed cotton, soft and breathable." /></label>
              <label style={muted}>Care instructions<textarea name="care_instructions" value={newProduct.care_instructions} onChange={updateNewProduct} rows={2} style={field} placeholder="Example: Machine wash cold with similar colours." /></label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}><label style={muted}>MRP<input name="mrp" type="number" min="0" step="0.01" value={newProduct.mrp} onChange={updateNewProduct} style={field} required /></label><label style={muted}>Sale price<input name="sale_price" type="number" min="0" step="0.01" value={newProduct.sale_price} onChange={updateNewProduct} style={field} required /></label></div>
              <div style={{ borderTop: '1px solid #edf1f5', paddingTop: 14, marginTop: 8 }}>
                <h4 style={{ margin: '0 0 8px' }}>Country-wise selling prices</h4>
                <p style={muted}>Set UAE and Saudi prices separately. Leave the country disabled until shipping, tax and payment are ready.</p>
                <b style={{ fontSize: 13 }}>UAE · AED</b>
                <label style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '8px 0' }}><input type="checkbox" name="available_ae" checked={newProduct.available_ae} onChange={updateNewProduct} /> Enable catalogue price for UAE</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}><label style={muted}>AED MRP<input name="price_ae_mrp" type="number" min="0" step="0.01" value={newProduct.price_ae_mrp} onChange={updateNewProduct} style={field} /></label><label style={muted}>AED sale price<input name="price_ae_sale" type="number" min="0" step="0.01" value={newProduct.price_ae_sale} onChange={updateNewProduct} style={field} /></label></div>
                <b style={{ fontSize: 13, display: 'block', marginTop: 14 }}>Saudi Arabia · SAR</b>
                <label style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '8px 0' }}><input type="checkbox" name="available_sa" checked={newProduct.available_sa} onChange={updateNewProduct} /> Enable catalogue price for Saudi Arabia</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}><label style={muted}>SAR MRP<input name="price_sa_mrp" type="number" min="0" step="0.01" value={newProduct.price_sa_mrp} onChange={updateNewProduct} style={field} /></label><label style={muted}>SAR sale price<input name="price_sa_sale" type="number" min="0" step="0.01" value={newProduct.price_sa_sale} onChange={updateNewProduct} style={field} /></label></div>
              </div>
              <label style={muted}>Opening stock<input name="stock_qty" type="number" min="0" step="1" value={newProduct.stock_qty} onChange={updateNewProduct} style={field} required /></label>
              <label style={muted}>Sizes (comma separated)<input name="sizes" value={newProduct.sizes} onChange={updateNewProduct} style={field} placeholder="0-3M, 3-6M, 6-9M" /></label>
              <label style={muted}>Opening stock by size (size:qty)<input name="size_stock" value={newProduct.size_stock} onChange={updateNewProduct} style={field} placeholder="0-3M:10, 3-6M:15, 6-9M:20" /></label>
              <label style={muted}>Images (up to 8)<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e => { const files = Array.from(e.target.files || []); if (files.length > 8) { setMessage('❌ Maximum 8 images.'); e.target.value = ''; return; } setNewImages(files); }} style={field} /></label>
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 12 }}><input type="checkbox" name="is_featured" checked={newProduct.is_featured} onChange={updateNewProduct} /> Set as this category’s front cover</label>
              <button type="submit" disabled={busy} style={{ ...primary, width: '100%', marginTop: 16 }}>{busy ? 'Saving…' : editingSlug ? 'Save product changes' : 'Save product'}</button>{editingSlug && <button type="button" onClick={cancelProductEdit} disabled={busy} style={{ ...primary, width: '100%', marginTop: 8, background: '#edf1f5', color: '#172536' }}>Cancel editing</button>}
            </form>
            <div style={panel}><h3 style={{ marginTop: 0 }}>Product catalogue ({products.length})</h3>{products.map(p => <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, borderTop: '1px solid #edf1f5', padding: '11px 0' }}><div><b>{p.name}</b><div style={muted}>{p.category} · {money(p.sale_price)} · Stock {p.stock_qty} · {p.is_active === false ? 'Inactive' : 'Active'}</div></div><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><button onClick={() => editProduct(p)} style={{ ...primary, padding: '7px 10px' }}>Edit</button><button onClick={() => toggleProductActive(p)} disabled={busy} style={{ ...primary, padding: '7px 10px', background: p.is_active === false ? '#e5f7ed' : '#fff4e5', color: '#172536' }}>{p.is_active === false ? 'Activate' : 'Deactivate'}</button><button onClick={() => setActive('Inventory')} style={{ ...primary, padding: '7px 10px', background: '#172536', color: '#fff' }}>Manage stock & images</button></div></div>)}</div>
          </div>}

          {active === 'Inventory' && <div style={{ display: 'grid', gap: 14 }}><div style={panel}><h3 style={{ marginTop: 0 }}>Size-wise stock levels</h3><p style={muted}>Enter the available quantity separately for every size. Saving updates the total stock automatically.</p>{productLoading ? <p>Loading products…</p> : products.map(p => <div key={p.id} style={{ padding: '15px 0', borderTop: '1px solid #edf1f5' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}><div><b>{p.name}</b><div style={muted}>{p.category} · {money(p.sale_price)} · Total stock: {p.stock_qty}</div></div><label style={muted}>Category<select value={categoryDrafts[p.slug] || p.category} onChange={e => setCategoryDrafts(c => ({ ...c, [p.slug]: e.target.value }))} style={field}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></label></div>{(Array.isArray(p.sizes) ? p.sizes : []).length ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(105px,1fr))', gap: 9, marginTop: 12 }}>{p.sizes.map(size => <label key={size} style={muted}>{size} Qty<input type="number" min="0" step="1" value={sizeStockDrafts[p.slug]?.[size] ?? ''} placeholder={p.stock_by_size ? '0' : 'Set qty'} onChange={e => setSizeStockDrafts(current => ({ ...current, [p.slug]: { ...(current[p.slug] || {}), [size]: e.target.value } }))} style={field} /></label>)}</div> : <><p style={muted}>Add sizes to this product before setting size-wise stock.</p><div style={{ display: 'flex', gap: 8, alignItems: 'end', flexWrap: 'wrap', marginTop: 12 }}><label style={{ ...muted, flex: '1 1 140px' }}>Total stock<input type="number" min="0" step="1" value={stockDrafts[p.slug] ?? String(p.stock_qty ?? 0)} onChange={e => setStockDrafts(current => ({ ...current, [p.slug]: e.target.value }))} style={field} /></label><button onClick={() => saveTotalStock(p)} disabled={busy} style={primary}>Save total stock</button></div></>}<div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}><button onClick={() => { const values = sizeStockDrafts[p.slug] || {}; if ((p.sizes || []).some(size => values[size] === '' || values[size] === undefined || !Number.isInteger(Number(values[size])) || Number(values[size]) < 0)) { setMessage('❌ Enter a whole-number stock quantity for every size.'); return; } saveStock({ ...p, stock_by_size: values, stock_qty: Object.values(values).reduce((sum, qty) => sum + Number(qty), 0) }); }} disabled={busy || !(p.sizes || []).length} style={primary}>Save size stock</button>{p.is_featured ? <span style={{ ...muted, alignSelf: 'center', color: '#087a48', fontWeight: 800 }}>✓ Category cover</span> : <button onClick={() => setCategoryCover(p)} disabled={busy} style={{ ...primary, background: '#ffc900', color: '#172536' }}>Set as Category Cover</button>}</div><div style={{ marginTop: 12 }}><ProductImageManager slug={p.slug}  initialImages={p.image_urls?.length ? p.image_urls : (p.image_url ? [p.image_url] : [])} onUploaded={loadProducts} /><button onClick={() => deleteProduct(p)} disabled={busy} style={{ ...primary, background: '#fff0f0', marginTop: 9 }}>Delete product</button></div></div>)}</div></div>}

          {active === 'Categories' && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 12 }}>{CATEGORIES.map(c => <div key={c} style={panel}><div style={muted}>CATEGORY</div><h2>{c}</h2><div style={{ fontSize: 28, fontWeight: 900 }}>{products.filter(p => p.category === c).length}</div><div style={muted}>Products</div><button style={{ ...primary, marginTop: 12 }} onClick={() => { setCategoryFilter(c); setActive('Inventory'); }}>View stock</button></div>)}</div>}

          {active === 'Customers' && <div style={panel}>
            <h3 style={{ marginTop: 0 }}>Registered customers · {registeredCustomers.length}</h3>
            <p style={muted}>Customer accounts created on the LOOPER LEAP website.</p>
            {customerLoading ? <p>Loading customer accounts…</p> : registeredCustomers.map((c) => <div key={c.id} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 8, padding: 12, borderTop: '1px solid #edf1f5' }}>
              <b>{c.name || 'Name not provided'}</b><span style={muted}>{c.email || 'No email'}</span><span style={muted}>{c.phone || 'Mobile not provided'}</span><span style={muted}>Joined: {c.created_at ? new Date(c.created_at).toLocaleDateString('en-IN') : '—'}</span><span style={{ ...muted, color: c.email_confirmed_at ? '#087a48' : '#a16207' }}>{c.email_confirmed_at ? 'Email verified' : 'Email pending verification'}</span>
            </div>)}
            {!customerLoading && !registeredCustomers.length && <p style={muted}>No registered customer accounts yet.</p>}
          </div>}

          {active === 'Payments' && <div style={panel}><h3 style={{ marginTop: 0 }}>Payment overview</h3><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', gap: 12 }}>{card('Recorded order value', money(totalSales), 'Excluding cancelled orders')}{card('COD orders', orders.filter(o => (o.payment_method || 'COD') === 'COD').length, 'Cash on Delivery')}{card('Online payment orders', orders.filter(o => o.payment_method === 'ONLINE').length, 'Razorpay payment records')}{card('Paid online', orders.filter(o => o.payment_method === 'ONLINE' && o.payment_status === 'Paid').length, 'Verified captured payments')}</div><div style={{ marginTop: 18 }}><h4>Recent payment records</h4>{orders.filter(o => o.payment_method === 'ONLINE').slice(0, 12).map(o => <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', padding: '10px 0', borderTop: '1px solid #edf1f5' }}><div><b>#{String(o.id).slice(0, 8).toUpperCase()}</b><div style={muted}>{o.payment_provider || 'Online'} · {o.gateway_payment_id || 'Payment reference pending'}</div></div><div style={{ textAlign: 'right' }}><b>{money(o.total_amount)}</b><div style={muted}>{o.payment_status || 'Pending'}</div></div></div>)}{!orders.some(o => o.payment_method === 'ONLINE') && <p style={muted}>No online payment records yet.</p>}</div><p style={muted}>Payment status is stored from verified Razorpay checkout and signed webhook events. Refund processing and settlement reconciliation are not enabled.</p></div>}

          {active === 'Analytics' && <div style={panel}><h3 style={{ marginTop: 0 }}>Analytics & Performance</h3><p style={muted}>View 30-day revenue, order trends, payment mix, catalogue health and customer metrics.</p><Link href="/admin/analytics" style={{ ...primary, display: 'inline-block', textDecoration: 'none' }}>Open Analytics Dashboard →</Link></div>}
          {active === 'Marketing' && <div style={panel}><h3 style={{ marginTop: 0 }}>Marketing & Retention</h3><p style={muted}>Create coupon campaigns, choose eligible markets and review newsletter consent records.</p><Link href="/admin/marketing" style={{ ...primary, display: 'inline-block', textDecoration: 'none' }}>Open Marketing Manager →</Link><p style={{ ...muted, marginTop: 12 }}>Email and SMS delivery integrations are not connected yet.</p></div>}
          {active === 'Shipping' && <div style={{ display: 'grid', gap: 10 }}>{orders.filter(o => ['Shipped', 'Delivered'].includes(o.status)).map(o => <div key={o.id} style={panel}><b>#{String(o.id).slice(0, 8).toUpperCase()} · {o.customer_name}</b><div style={muted}>{o.phone} · {o.status}</div><div style={{ marginTop: 8 }}>Tracking: {o.tracking_number || 'Not added'}</div></div>)}{!orders.some(o => ['Shipped', 'Delivered'].includes(o.status)) && <div style={panel}>No shipped orders yet. Update an order status and tracking number in Orders.</div>}<p style={muted}>Carrier booking and live courier tracking are not connected yet.</p></div>}

          {active === 'Reports' && <div style={panel}><h3 style={{ marginTop: 0 }}>Store report</h3><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', gap: 12 }}>{card('Total orders', orders.length, 'All recorded orders')}{card('Net recorded sales', money(totalSales), 'Cancelled orders excluded')}{card('Average order value', money(orders.filter(o => o.status !== 'Cancelled').length ? totalSales / orders.filter(o => o.status !== 'Cancelled').length : 0), 'Based on non-cancelled orders')}{card('Products in stock', products.filter(p => Number(p.stock_qty) > 0).length, 'Catalogue items with stock')}</div><h4>Order status breakdown</h4>{STATUSES.map(s => <div key={s} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderTop: '1px solid #edf1f5' }}><span>{s}</span><b>{orders.filter(o => (o.status || 'Placed') === s).length}</b></div>)}</div>}
          <p style={{ ...muted, marginTop: 20 }}>Dashboard figures are calculated from the current Supabase records returned by the admin APIs.</p>
        </section>
      </div>
      <style jsx>{`
        @media (max-width: 760px) {
          div[style*="grid-template-columns: minmax(0px, 220px)"] { grid-template-columns: 1fr !important; }
          aside { border-right: 0 !important; border-bottom: 1px solid #e5ebf2; padding: 8px !important; overflow-x: auto; }
          aside nav { display: flex !important; min-width: max-content; }
          aside nav button { white-space: nowrap; }
          aside > div:last-child { display: none; }
          section { padding: 16px 12px !important; }
        }
        @media (max-width: 560px) {
          section article { padding: 14px !important; }
        }
      `}</style>
    </main>
  );
}
