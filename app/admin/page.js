'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import ProductImageManager from '@/components/admin/ProductImageManager';
import BrandWordmark from '@/components/BrandWordmark';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { isValidHsnCode, isValidGstRate } from '@/lib/india-only.mjs';

const CATEGORIES = ['Baby', 'Boys', 'Girls', 'Maternity'];
const STATUSES = ['Placed', 'Confirmed', 'Processing', 'Packed', 'Shipped', 'Delivered', 'Cancelled'];
const RETURN_STATUSES = ['Requested', 'Approved', 'Rejected', 'Received', 'Refunded'];
const NAV = [
  ['Overview', '▦'], ['Orders', '▤'], ['Returns', '↩'], ['Products', '◇'], ['Inventory', '▥'],
  ['Categories', '▧'], ['Customers', '♙'], ['Payments', '₹'], ['Shipping', '➜'], ['Reports', '▥']
];
const EMPTY_PRODUCT = {
  name: '', slug: '', category: 'Baby', description: '', fabric_details: '', care_instructions: '', color: '', gender: '', age_group: '', item_group_id: '', product_type: '', google_product_category: '', mrp: '',
  sale_price: '', stock_qty: '', sizes: '', size_stock: '', image_url: '', hsn_code: '', gst_rate: '', is_featured: false, is_active: true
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
  const [returns, setReturns] = useState([]);
  const [returnLoading, setReturnLoading] = useState(false);
  const [returnDrafts, setReturnDrafts] = useState({});
  const [refundDrafts, setRefundDrafts] = useState({});
  const [registeredCustomers, setRegisteredCustomers] = useState([]);
  const [customerLoading, setCustomerLoading] = useState(false);
  const [customerPage, setCustomerPage] = useState(1);
  const [customerPageSize, setCustomerPageSize] = useState(25);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerSearchInput, setCustomerSearchInput] = useState('');
  const [customerSortBy, setCustomerSortBy] = useState('created_at');
  const [customerSortDirection, setCustomerSortDirection] = useState('desc');
  const [customerEmailStatus, setCustomerEmailStatus] = useState('all');
  const [customerTotal, setCustomerTotal] = useState(0);
  const [customerTotalPages, setCustomerTotalPages] = useState(0);
  const [productLoading, setProductLoading] = useState(false);
  const [productPage, setProductPage] = useState(1);
  const [productTotal, setProductTotal] = useState(0);
  const [filteredProductTotal, setFilteredProductTotal] = useState(0);
  const [productSearchInput, setProductSearchInput] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [productTotalPages, setProductTotalPages] = useState(1);
  const [categoryCounts, setCategoryCounts] = useState(null);
  const [lowStockProducts, setLowStockProducts] = useState([]);
  const [lowStockCount, setLowStockCount] = useState(null);
  const [orderLoading, setOrderLoading] = useState(false);
  const [stockDrafts, setStockDrafts] = useState({});
  const [sizeStockDrafts, setSizeStockDrafts] = useState({});
  const [categoryDrafts, setCategoryDrafts] = useState({});
  const [hsnDrafts, setHsnDrafts] = useState({});
  const [gstDrafts, setGstDrafts] = useState({});
  const [orderDrafts, setOrderDrafts] = useState({});
  const [trackingDrafts, setTrackingDrafts] = useState({});
  const [newProduct, setNewProduct] = useState(EMPTY_PRODUCT);
  const [editingProductId, setEditingProductId] = useState(null);
  const [newImages, setNewImages] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState('All');

  useEffect(() => {
    let active = true;
    try {
      getSupabaseBrowserClient().auth.getSession().then(({ data, error }) => {
        if (active && !error && data?.session) setLoggedIn(true);
      }).catch(() => {
        if (active) setMessage('Could not verify the admin session. Please sign in again.');
      });
    } catch (error) {
      if (active) setMessage(error.message || 'Customer account service is not configured yet.');
    }
    return () => { active = false; };
  }, []);

  const loadProducts = useCallback(async (page = 1, category = null, search = '') => {
    setProductLoading(true);
    try {
      const session = (await getSupabaseBrowserClient().auth.getSession()).data.session;
      if (!session?.access_token) throw new Error('Admin session expired. Please sign in again.');
      const query = new URLSearchParams({ page: String(page), page_size: '100' });
      if (category) query.set('category', category);
      if (search) query.set('search', search);
      const response = await fetch(`/api/admin/products?${query.toString()}`, { headers: { Authorization: `Bearer ${session.access_token}` }, cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load products.');
      const rows = result.products || [];
      setProducts(rows);
      setProductPage(Number(result.page) || page);
      setFilteredProductTotal(Number(result.total) || 0);
      setProductSearch(search);
      setProductTotal(Number(result.catalogue_total ?? result.total) || 0);
      setProductTotalPages(Math.max(1, Number(result.total_pages) || 1));
      setCategoryCounts(result.category_counts || null);
      setLowStockCount(result.low_stock_count == null ? null : Number(result.low_stock_count));
      setLowStockProducts(Array.isArray(result.low_stock_products) ? result.low_stock_products : []);
      setStockDrafts(Object.fromEntries(rows.map(p => [p.slug, String(p.stock_qty ?? 0)])));
      setSizeStockDrafts(Object.fromEntries(rows.map(p => [p.slug, p.stock_by_size && typeof p.stock_by_size === 'object' ? { ...p.stock_by_size } : Object.fromEntries((Array.isArray(p.sizes) ? p.sizes : []).map(size => [size, '']))])));
      setCategoryDrafts(Object.fromEntries(rows.map(p => [p.slug, CATEGORIES.includes(p.category) ? p.category : 'Baby'])));
      setHsnDrafts(Object.fromEntries(rows.map(p => [p.slug, p.hsn_code || ''])));
      setGstDrafts(Object.fromEntries(rows.map(p => [p.slug, p.gst_rate == null ? '' : String(p.gst_rate)])));
    } catch (error) { setMessage('❌ ' + error.message); }
    finally { setProductLoading(false); }
  }, []);

  const loadOrders = useCallback(async () => {
    setOrderLoading(true);
    try {
      const session = (await getSupabaseBrowserClient().auth.getSession()).data.session;
      if (!session?.access_token) throw new Error('Admin session expired. Please sign in again.');
      const firstResponse = await fetch('/api/admin/orders?page=1&page_size=100', { headers: { Authorization: `Bearer ${session.access_token}` }, cache: 'no-store' });
      const firstResult = await firstResponse.json();
      if (!firstResponse.ok) throw new Error(firstResult.error || 'Could not load orders.');
      const rows = [...(firstResult.orders || [])];
      for (let page = 2; page <= Number(firstResult.total_pages || 1); page += 1) {
        const pageResponse = await fetch(`/api/admin/orders?page=${page}&page_size=100`, { headers: { Authorization: `Bearer ${session.access_token}` }, cache: 'no-store' });
        const pageResult = await pageResponse.json();
        if (!pageResponse.ok) throw new Error(pageResult.error || 'Could not load all order pages.');
        rows.push(...(pageResult.orders || []));
      }
      setOrders(rows);
      setOrderDrafts(Object.fromEntries(rows.map(o => [o.id, o.status || 'Placed'])));
      setTrackingDrafts(Object.fromEntries(rows.map(o => [o.id, o.tracking_number || ''])));
    } catch (error) { setMessage('❌ ' + error.message); }
    finally { setOrderLoading(false); }
  }, []);

  const loadReturns = useCallback(async () => {
    setReturnLoading(true);
    try {
      const response = await fetch('/api/admin/returns', { headers: { Authorization: `Bearer ${(await getSupabaseBrowserClient().auth.getSession()).data.session.access_token}` }, cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load return requests.');
      const rows = result.returns || [];
      setReturns(rows);
      setReturnDrafts(Object.fromEntries(rows.map(item => [item.id, item.status || 'Requested'])));
    } catch (error) { setMessage('❌ ' + error.message); }
    finally { setReturnLoading(false); }
  }, []);

  const loadCustomers = useCallback(async () => {
    setCustomerLoading(true);
    try {
      const query = new URLSearchParams({ page: String(customerPage), page_size: String(customerPageSize), search: customerSearch, sort_by: customerSortBy, sort_direction: customerSortDirection, email_status: customerEmailStatus });
      const session = (await getSupabaseBrowserClient().auth.getSession()).data.session;
      if (!session?.access_token) throw new Error('Admin session expired. Please sign in again.');
      const response = await fetch('/api/admin/customers?' + query.toString(), { headers: { Authorization: 'Bearer ' + session.access_token }, cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load customers.');
      setRegisteredCustomers(result.customers || []);
      setCustomerTotal(Number(result.total) || 0);
      setCustomerTotalPages(Number(result.total_pages) || 0);
    } catch (error) { setMessage('❌ ' + error.message); }
    finally { setCustomerLoading(false); }
  }, [customerPage, customerPageSize, customerSearch, customerSortBy, customerSortDirection, customerEmailStatus]);

  useEffect(() => {
    if (loggedIn) {
      loadProducts();
      loadOrders();
      loadReturns();
    }
  }, [loggedIn, loadProducts, loadOrders, loadReturns]);

  useEffect(() => {
    if (loggedIn) loadCustomers();
  }, [loggedIn, loadCustomers]);

  const totalSales = orders.filter(o => o.status !== 'Cancelled').reduce((sum, o) => sum + Number(o.total_amount || 0), 0);
  const lowStock = lowStockProducts;
  const filteredProducts = products.filter(p => categoryFilter === 'All' || p.category === categoryFilter);

  async function saveOrder(order) {
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/admin/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${(await getSupabaseBrowserClient().auth.getSession()).data.session.access_token}` },
        body: JSON.stringify({ id: order.id, status: orderDrafts[order.id] || order.status || 'Placed', tracking_number: trackingDrafts[order.id] || '' })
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
      await loadProducts(productPage, categoryFilter === 'All' ? null : categoryFilter, productSearch);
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
      await loadProducts(productPage, categoryFilter === 'All' ? null : categoryFilter, productSearch);
    } catch (error) { setMessage('❌ ' + error.message); }
    finally { setBusy(false); }
  }

  async function deleteProduct(product) {
    if (!window.confirm('Archive ' + product.name + '? It will be hidden from the store. Existing order history and product images will be kept.')) return;
    setBusy(true);
    try {
      const response = await fetch('/api/admin/products', { method: 'DELETE', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${(await getSupabaseBrowserClient().auth.getSession()).data.session.access_token}` }, body: JSON.stringify({ slug: product.slug }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Delete failed.');
      setMessage('✅ Product archived. Existing order history and images were preserved.');
      await loadProducts(productPage, categoryFilter === 'All' ? null : categoryFilter, productSearch);
    } catch (error) { setMessage('❌ ' + error.message); }
    finally { setBusy(false); }
  }

  async function saveReturn(item) {
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/admin/returns', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${(await getSupabaseBrowserClient().auth.getSession()).data.session.access_token}` },
        body: JSON.stringify({ id: item.id, status: returnDrafts[item.id] || item.status || 'Requested', ...(returnDrafts[item.id] === 'Refunded' ? (refundDrafts[item.id] || {}) : {}) })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Return update failed.');
      setMessage('✅ Return request updated.');
      await loadReturns();
    } catch (error) { setMessage('❌ ' + error.message); }
    finally { setBusy(false); }
  }

  async function addProduct(event) {
    event.preventDefault(); setBusy(true); setMessage('');
    const slug = newProduct.slug.trim();
    try {
      const response = await fetch('/api/admin/products', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${(await getSupabaseBrowserClient().auth.getSession()).data.session.access_token}` },
        body: JSON.stringify({ ...newProduct, ...(editingProductId ? { id: editingProductId } : {}), slug, mrp: Number(newProduct.mrp), sale_price: Number(newProduct.sale_price), stock_qty: Number(newProduct.stock_qty), sizes: newProduct.sizes.split(',').map(s => s.trim()).filter(Boolean), ...(newProduct.size_stock.trim() ? { stock_by_size: Object.fromEntries(newProduct.size_stock.split(',').map(pair => pair.trim()).filter(Boolean).map(pair => { const [size, qty] = pair.split(':'); return [size.trim(), Number(qty)]; })) } : {}) })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Product save failed.');
      if (newImages.length) {
        const form = new FormData(); form.append('slug', slug); form.append('replace', 'true');
        newImages.forEach(file => form.append('images', file));
        const imageResponse = await fetch('/api/admin/product-images', { method: 'POST', headers: { Authorization: `Bearer ${(await getSupabaseBrowserClient().auth.getSession()).data.session.access_token}` }, body: form });
        const imageResult = await imageResponse.json();
        if (!imageResponse.ok) throw new Error('Product saved, image upload failed: ' + (imageResult.error || 'Upload failed'));
      }
      const wasEditing = Boolean(editingProductId);
      setNewProduct(EMPTY_PRODUCT); setNewImages([]); setEditingProductId(null);
      setMessage(wasEditing ? '✅ Product updated.' : '✅ Product created.');
      setCategoryFilter('All');
      setProductSearchInput('');
      await loadProducts(1, null, '');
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

  async function sendAdminPasswordReset() {
    setMessage('');
    setBusy(true);
    try {
      if (!email.trim()) throw new Error('Enter your admin email address first.');
      const { error } = await getSupabaseBrowserClient().auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: `${window.location.origin}/admin/reset-password`,
      });
      if (error) throw error;
      setMessage('If this email belongs to an admin account, a password reset link has been sent. Check your inbox and spam folder.');
    } catch (error) {
      setMessage('❌ ' + (error.message || 'Could not send reset email.'));
    } finally {
      setBusy(false);
    }
  }

  async function signOutAdmin() {
    await getSupabaseBrowserClient().auth.signOut();
    setLoggedIn(false); setEmail(''); setLoginPassword(''); setProducts([]); setOrders([]); setRegisteredCustomers([]);
  }

  function updateNewProduct(event) {
    const { name, value, type, checked } = event.target;
    setNewProduct(current => ({ ...current, [name]: type === 'checkbox' ? checked : value,
      ...(name === 'name' && !editingProductId ? { slug: value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') } : {}) }));
  }

  function editProduct(product) {
    setEditingProductId(product.id);
    setNewProduct({
      ...EMPTY_PRODUCT,
      name: product.name || '',
      slug: product.slug || '',
      category: product.category || 'Baby',
      description: product.description || '',
      fabric_details: product.fabric_details || '',
      care_instructions: product.care_instructions || '',
      color: product.color || '', gender: product.gender || '', age_group: product.age_group || '', item_group_id: product.item_group_id || '', product_type: product.product_type || '', google_product_category: product.google_product_category || '',
      mrp: String(product.mrp ?? ''),
      sale_price: String(product.sale_price ?? ''),
      stock_qty: String(product.stock_qty ?? ''),
      sizes: Array.isArray(product.sizes) ? product.sizes.join(', ') : '',
      size_stock: product.stock_by_size && typeof product.stock_by_size === 'object'
        ? Object.entries(product.stock_by_size).map(([size, qty]) => `${size}:${qty}`).join(', ')
        : '',
      image_url: product.image_url || '',
      hsn_code: product.hsn_code || '',
      gst_rate: product.gst_rate == null ? '' : String(product.gst_rate),
      is_featured: Boolean(product.is_featured),
      is_active: product.is_active !== false,
    });
    setNewImages([]);
    setCategoryFilter('All');
    setActive('Products');
    setMessage(`Editing ${product.name}. The published URL slug is locked to preserve existing links.`);
  }

  function cancelProductEdit() {
    setEditingProductId(null);
    setNewProduct(EMPTY_PRODUCT);
    setNewImages([]);
    setMessage('Product editing cancelled.');
  }

  if (!loggedIn) return (
    <main className="kids-store" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20, background: '#f4f8fc' }}>
      <form onSubmit={signInAdmin} style={{ ...panel, width: 'min(100%,390px)', textAlign: 'center', padding: 30 }}>
        <div className="ll-admin-brand"><BrandWordmark /></div>
        <h2 style={{ marginBottom: 6 }}>Admin Sign In</h2><p style={muted}>Store management portal</p>
        <input type="email" placeholder="Admin email" value={email} onChange={e => setEmail(e.target.value)} style={field} autoComplete="username" required />
        <input type="password" placeholder="Admin password" value={loginPassword} onChange={e => setLoginPassword(e.target.value)} style={field} autoComplete="current-password" required />
        <button type="submit" style={{ ...primary, width: '100%', marginTop: 14 }}>Sign in</button>
        <button type="button" onClick={sendAdminPasswordReset} disabled={busy} style={{ display: 'block', width: '100%', marginTop: 14, border: 0, background: 'transparent', color: '#087fa0', fontWeight: 700, cursor: 'pointer' }}>Forgot admin password?</button>
        {message && <p>{message}</p>}<p style={{ marginTop: 18 }}><Link href="/">← Back to store</Link></p>
      </form>
    </main>
  );

  const heading = {
    Overview: ['Overview', 'Your store performance at a glance.'],
    Orders: ['Orders', 'Review customer purchases and update order progress.'],
    Returns: ['Returns', 'Review return requests and record the decision or receipt.'],
    Products: ['Products', 'Create products and manage product images.'],
    Inventory: ['Inventory', 'Monitor stock levels and update quantities.'],
    Categories: ['Categories', 'View product counts by your store categories.'],
    Customers: ['Customers', 'All registered customer accounts and contact details.'],
    Payments: ['Payments', 'Payment methods and recorded order values.'],
    Shipping: ['Shipping', 'Shipment progress and tracking references.'],
    Reports: ['Reports', 'Sales and order summaries from recorded orders.']
  }[active];

  const card = (label, value, note) => <div key={label} style={{ ...panel, padding: 18 }}><div style={muted}>{label}</div><div style={{ fontSize: 27, fontWeight: 900, margin: '7px 0' }}>{value}</div><div style={muted}>{note}</div></div>;
  const renderProductPagination = (category = null, search = productSearch) => (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', padding: '12px 0' }}>
      <span style={muted}>Page {productPage} of {productTotalPages} · {filteredProductTotal.toLocaleString('en-IN')} matching products · 100 per page</span>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" onClick={() => loadProducts(productPage - 1, category, search)} disabled={productLoading || productPage <= 1} style={{ ...primary, background: '#fff', color: '#172536' }}>Previous</button>
        <button type="button" onClick={() => loadProducts(productPage + 1, category, search)} disabled={productLoading || productPage >= productTotalPages} style={primary}>Next</button>
      </div>
    </div>
  );

  return (
    <main className="kids-store" style={{ minHeight: '100vh', background: '#f4f7fb', color: '#172536' }}>
      <header style={{ background: '#fff', borderBottom: '1px solid #e5ebf2', padding: '13px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div className="ll-admin-brand ll-admin-brand-header"><BrandWordmark /><span className="ll-admin-brand-caption">STORE MANAGEMENT</span></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Link href="/admin/invoices" style={{ ...muted, textDecoration: 'none', fontWeight: 800 }}>GST Invoices ↗</Link><Link href="/admin/coupons" style={{ ...muted, textDecoration: 'none', fontWeight: 800 }}>Coupons & Marketing ↗</Link><Link href="/" style={{ ...muted, textDecoration: 'none' }}>View Store ↗</Link><button onClick={signOutAdmin} style={{ ...primary, background: '#172536', color: '#fff' }}>Logout</button></div>
      </header>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,220px) minmax(0,1fr)', minHeight: 'calc(100vh - 68px)' }}>
        <aside style={{ background: '#fff', borderRight: '1px solid #e5ebf2', padding: 14 }}>
          <div style={{ ...muted, fontWeight: 800, padding: '8px 10px 12px', letterSpacing: 1 }}>MANAGEMENT</div>
          <nav style={{ display: 'grid', gap: 5 }}>
            {NAV.map(([label, symbol]) => <button key={label} onClick={() => { setActive(label); setMessage(''); if (label === 'Products') { setCategoryFilter('All'); setProductSearchInput(''); loadProducts(1, null, ''); } }} style={{ border: 0, textAlign: 'left', padding: '12px 11px', borderRadius: 10, cursor: 'pointer', fontWeight: active === label ? 850 : 600, background: active === label ? '#e5f8fe' : 'transparent', color: active === label ? '#007da3' : '#526174' }}>{symbol}　{label}</button>)}
          </nav>
          <div style={{ ...panel, padding: 12, marginTop: 24, background: '#f8fbfd' }}><div style={{ fontWeight: 800, fontSize: 12 }}>LOOPER LEAP</div><div style={muted}>Admin workspace</div></div>
        </aside>
        <section style={{ padding: '24px clamp(14px,3vw,32px)', minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14, alignItems: 'flex-start', flexWrap: 'wrap', marginBottom: 20 }}>
            <div><h1 style={{ margin: 0, fontSize: 29 }}>{heading[0]}</h1><p style={{ ...muted, marginTop: 5 }}>{heading[1]}</p></div>
            <button onClick={() => { loadProducts(productPage, categoryFilter === 'All' ? null : categoryFilter, productSearch); loadOrders(); loadCustomers(); }} style={primary} disabled={productLoading || orderLoading}>↻ Refresh data</button>
          </div>
          {message && <div role="status" style={{ ...panel, marginBottom: 16, padding: 12, background: '#fff9e8', borderColor: '#f4df9a', fontWeight: 700 }}>{message}</div>}

          {active === 'Overview' && <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(155px,1fr))', gap: 12, marginBottom: 18 }}>
              {card('Total orders', orders.length, 'Orders recorded')}
              {card('Sales value', money(totalSales), 'Excludes cancelled orders')}
              {card('Products', productTotal.toLocaleString('en-IN'), 'Products in catalogue')}
              {card('Low stock', lowStockCount == null ? '—' : lowStockCount.toLocaleString('en-IN'), '5 units or fewer')}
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
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(155px,1fr))', gap: 9, marginTop: 12 }}><label style={muted}>Status<select value={orderDrafts[order.id] || order.status || 'Placed'} onChange={e => setOrderDrafts(c => ({ ...c, [order.id]: e.target.value }))} style={field}>{STATUSES.filter(s => s !== 'Cancelled').map(s => <option key={s}>{s}</option>)}</select></label><label style={muted}>Tracking number<input value={trackingDrafts[order.id] || ''} onChange={e => setTrackingDrafts(c => ({ ...c, [order.id]: e.target.value }))} style={field} placeholder="Enter tracking number" /></label><button onClick={() => saveOrder(order)} disabled={busy} style={{ ...primary, alignSelf: 'end' }}>Save order</button></div>
            </article>)}
            {!orderLoading && !orders.length && <div style={panel}>No orders found yet.</div>}
          </div>}

          {active === 'Returns' && <div style={{ display: 'grid', gap: 12 }}>
            {returnLoading ? <p>Loading return requests…</p> : returns.map(item => <article key={item.id} style={panel}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <div><b>Return #{String(item.id).slice(0, 8).toUpperCase()}</b><div style={muted}>Order #{String(item.order_id).slice(0, 8).toUpperCase()} · {item.customer_phone}</div></div>
                <span style={muted}>{item.created_at ? new Date(item.created_at).toLocaleString('en-IN') : ''}</span>
              </div>
              <p style={{ whiteSpace: 'pre-wrap' }}>{item.reason}</p>
              {item.refund_processed_at && <p style={muted}>Refund recorded: {money(item.refund_amount)} · {item.refund_method} · Ref: {item.refund_reference} · {new Date(item.refund_processed_at).toLocaleString('en-IN')}</p>}
              <div style={{ display: 'flex', gap: 10, alignItems: 'end', flexWrap: 'wrap' }}>
                <label style={{ ...muted, minWidth: 180 }}>Return status<select value={returnDrafts[item.id] || item.status || 'Requested'} onChange={e => setReturnDrafts(current => ({ ...current, [item.id]: e.target.value }))} style={field}>{RETURN_STATUSES.map(status => <option key={status}>{status}</option>)}</select></label>
                {(returnDrafts[item.id] || item.status) === 'Refunded' && item.status !== 'Refunded' && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 8, width: '100%' }}>
                  <label style={muted}>Refund amount (₹)<input type="number" min="0.01" step="0.01" value={refundDrafts[item.id]?.refund_amount || ''} onChange={e => setRefundDrafts(current => ({ ...current, [item.id]: { ...(current[item.id] || {}), refund_amount: e.target.value } }))} style={field} /></label>
                  <label style={muted}>Settlement method<select value={refundDrafts[item.id]?.refund_method || 'RAZORPAY'} onChange={e => setRefundDrafts(current => ({ ...current, [item.id]: { ...(current[item.id] || {}), refund_method: e.target.value } }))} style={field}><option value="RAZORPAY">Razorpay (manual record)</option><option value="BANK_TRANSFER">Bank transfer</option><option value="UPI">UPI</option><option value="COD_MANUAL">COD manual settlement</option></select></label>
                  <label style={muted}>Transaction / settlement reference<input value={refundDrafts[item.id]?.refund_reference || ''} onChange={e => setRefundDrafts(current => ({ ...current, [item.id]: { ...(current[item.id] || {}), refund_reference: e.target.value } }))} style={field} maxLength={100} /></label>
                  <label style={muted}>Internal note<input value={refundDrafts[item.id]?.refund_note || ''} onChange={e => setRefundDrafts(current => ({ ...current, [item.id]: { ...(current[item.id] || {}), refund_note: e.target.value } }))} style={field} maxLength={500} /></label>
                </div>}
                <button onClick={() => saveReturn(item)} disabled={busy} style={primary}>Save status</button>
              </div>
              <p style={muted}>Refunded status records an externally completed settlement after entering its transaction reference. This does not initiate a Razorpay, bank or UPI payment.</p>
            </article>)}
            {!returnLoading && !returns.length && <div style={panel}>No return requests received.</div>}
          </div>}

          {active === 'Products' && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 14, alignItems: 'start' }}>
            <form onSubmit={addProduct} style={panel}><h3 style={{ marginTop: 0 }}>{editingProductId ? 'Edit product' : 'Add product'}</h3>
              <label style={muted}>Product name<input name="name" value={newProduct.name} onChange={updateNewProduct} style={field} required /></label>
              <label style={muted}>Product slug<input name="slug" value={newProduct.slug} onChange={updateNewProduct} style={field} required disabled={Boolean(editingProductId)} /></label>
              {editingProductId && <p style={muted}>The published URL is locked during editing to protect existing customer and Google links.</p>}
              <label style={muted}>Category<select name="category" value={newProduct.category} onChange={updateNewProduct} style={field}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></label>
              <label style={muted}>Description<textarea name="description" value={newProduct.description} onChange={updateNewProduct} rows={3} style={field} /></label>
              <label style={muted}>Fabric & feel<textarea name="fabric_details" value={newProduct.fabric_details} onChange={updateNewProduct} rows={2} style={field} placeholder="Example: Premium combed cotton, soft and breathable." /></label>
              <label style={muted}>Care instructions<textarea name="care_instructions" value={newProduct.care_instructions} onChange={updateNewProduct} rows={2} style={field} placeholder="Example: Machine wash cold with similar colours." /></label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}><label style={muted}>MRP<input name="mrp" type="number" min="0" step="0.01" value={newProduct.mrp} onChange={updateNewProduct} style={field} required /></label><label style={muted}>Sale price<input name="sale_price" type="number" min="0" step="0.01" value={newProduct.sale_price} onChange={updateNewProduct} style={field} required /></label></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}><label style={muted}>HSN code<input name="hsn_code" inputMode="numeric" pattern="([0-9]{4}|[0-9]{6}|[0-9]{8})" value={newProduct.hsn_code} onChange={updateNewProduct} style={field} placeholder="4, 6 or 8 digit HSN" /></label><label style={muted}>GST rate (%)<input name="gst_rate" type="number" min="0" max="28" step="0.01" value={newProduct.gst_rate} onChange={updateNewProduct} style={field} placeholder="As per HSN classification" /></label></div>
               <label style={muted}>Opening stock<input name="stock_qty" type="number" min="0" step="1" value={newProduct.stock_qty} onChange={updateNewProduct} style={field} required /></label>
              <label style={muted}>Verified colour<input name="color" value={newProduct.color} onChange={updateNewProduct} style={field} placeholder="Actual product colour" /></label>
              <label style={muted}>Gender<select name="gender" value={newProduct.gender} onChange={updateNewProduct} style={field}><option value="">Not set</option><option value="male">Male</option><option value="female">Female</option><option value="unisex">Unisex</option></select></label>
              <label style={muted}>Age group<select name="age_group" value={newProduct.age_group} onChange={updateNewProduct} style={field}><option value="">Not set</option><option value="newborn">Newborn</option><option value="infant">Infant</option><option value="toddler">Toddler</option><option value="kids">Kids</option><option value="adult">Adult</option></select></label>
              <label style={muted}>Item group ID<input name="item_group_id" value={newProduct.item_group_id} onChange={updateNewProduct} style={field} placeholder="Same style ID across variants" /></label>
              <label style={muted}>Product type<input name="product_type" value={newProduct.product_type} onChange={updateNewProduct} style={field} placeholder="Verified category path" /></label>
              <label style={muted}>Google product category (optional)<input name="google_product_category" value={newProduct.google_product_category} onChange={updateNewProduct} style={field} placeholder="Verified Google category only" /></label>
              <label style={muted}>Sizes (comma separated)<input name="sizes" value={newProduct.sizes} onChange={updateNewProduct} style={field} placeholder="0-3M, 3-6M, 6-9M" required /></label>
              <label style={muted}>Opening stock by size (size:qty)<input name="size_stock" value={newProduct.size_stock} onChange={updateNewProduct} style={field} placeholder="0-3M:10, 3-6M:15, 6-9M:20" /></label>
              <label style={muted}>{editingProductId ? 'Replace product images (optional, up to 8)' : 'Images (up to 8)'}<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e => { const files = Array.from(e.target.files || []); if (files.length > 8) { setMessage('❌ Maximum 8 images.'); e.target.value = ''; return; } setNewImages(files); }} style={field} /></label>
              {editingProductId && <p style={muted}>Leave images empty to keep the current gallery unchanged.</p>}
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 12 }}><input type="checkbox" name="is_featured" checked={newProduct.is_featured} onChange={updateNewProduct} /> Set as this category’s front cover</label>
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10 }}><input type="checkbox" name="is_active" checked={newProduct.is_active} onChange={updateNewProduct} /> Active on India storefront</label>
              <button type="submit" disabled={busy} style={{ ...primary, width: '100%', marginTop: 16 }}>{editingProductId ? 'Update product' : 'Save product'}</button>
              {editingProductId && <button type="button" onClick={cancelProductEdit} disabled={busy} style={{ ...primary, width: '100%', marginTop: 8, background: '#fff', color: '#172536' }}>Cancel editing</button>}
            </form>
            <form onSubmit={event => { event.preventDefault(); loadProducts(1, null, productSearchInput.trim()); }} style={{ ...panel, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'end' }}>
              <label style={{ ...muted, flex: '1 1 240px' }}>Search product name<input value={productSearchInput} onChange={event => setProductSearchInput(event.target.value)} style={field} maxLength={100} placeholder="Enter product name" /></label>
              <button type="submit" disabled={productLoading} style={primary}>Search</button>
              <button type="button" disabled={productLoading} onClick={() => { setProductSearchInput(''); loadProducts(1, null, ''); }} style={{ ...primary, background: '#fff', color: '#172536' }}>Clear</button>
            </form>
            <div style={panel}><h3 style={{ marginTop: 0 }}>Product catalogue ({productTotal.toLocaleString('en-IN')})</h3>{products.map(p => <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, borderTop: '1px solid #edf1f5', padding: '11px 0' }}><div><b>{p.name}</b><div style={muted}>{p.category} · {money(p.sale_price)} · Stock {p.stock_qty} · {p.is_active === false ? 'Archived' : 'Active'}</div></div><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><button onClick={() => editProduct(p)} style={{ ...primary, padding: '7px 10px', background: '#e8f5fb', color: '#075b78' }}>Edit</button><button onClick={() => setActive('Inventory')} style={{ ...primary, padding: '7px 10px' }}>Manage</button></div></div>)}</div>
            {renderProductPagination(null, productSearch)}
          </div>}

          {active === 'Inventory' && <div style={{ display: 'grid', gap: 14 }}><div style={panel}><h3 style={{ marginTop: 0 }}>Size-wise stock levels</h3><p style={muted}>Enter the available quantity separately for every size. Saving updates the total stock automatically.</p><label style={{ ...muted, display: "block", maxWidth: 260, marginBottom: 12 }}>Filter category<select value={categoryFilter} onChange={event => { const next = event.target.value; setCategoryFilter(next); loadProducts(1, next === 'All' ? null : next, productSearch); }} style={field}><option value="All">All categories</option>{CATEGORIES.map(category => <option key={category} value={category}>{category}</option>)}</select></label>{productLoading ? <p>Loading products…</p> : products.filter(product => categoryFilter === "All" || product.category === categoryFilter).map(p => <div key={p.id} style={{ padding: '15px 0', borderTop: '1px solid #edf1f5' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}><div><b>{p.name}</b><div style={muted}>{p.category} · {money(p.sale_price)} · Total stock: {p.stock_qty}</div></div><label style={muted}>Category<select value={categoryDrafts[p.slug] || p.category} onChange={e => setCategoryDrafts(c => ({ ...c, [p.slug]: e.target.value }))} style={field}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></label></div>{(Array.isArray(p.sizes) ? p.sizes : []).length ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(105px,1fr))', gap: 9, marginTop: 12 }}>{p.sizes.map(size => <label key={size} style={muted}>{size} Qty<input type="number" min="0" step="1" value={sizeStockDrafts[p.slug]?.[size] ?? ''} placeholder={p.stock_by_size ? '0' : 'Set qty'} onChange={e => setSizeStockDrafts(current => ({ ...current, [p.slug]: { ...(current[p.slug] || {}), [size]: e.target.value } }))} style={field} /></label>)}</div> : <p style={muted}>Add sizes to this product before setting size-wise stock.</p>}<div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}><button onClick={() => { const values = sizeStockDrafts[p.slug] || {}; if ((p.sizes || []).some(size => values[size] === '' || values[size] === undefined || !Number.isInteger(Number(values[size])) || Number(values[size]) < 0)) { setMessage('❌ Enter a whole-number stock quantity for every size.'); return; } saveStock({ ...p, stock_by_size: values, stock_qty: Object.values(values).reduce((sum, qty) => sum + Number(qty), 0) }); }} disabled={busy || !(p.sizes || []).length} style={primary}>Save size stock</button>{p.is_featured ? <span style={{ ...muted, alignSelf: 'center', color: '#087a48', fontWeight: 800 }}>✓ Category cover</span> : <button onClick={() => setCategoryCover(p)} disabled={busy} style={{ ...primary, background: '#ffc900', color: '#172536' }}>Set as Category Cover</button>}</div><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 12 }}><label style={muted}>HSN code<input value={hsnDrafts[p.slug] ?? p.hsn_code ?? ''} onChange={e => setHsnDrafts(current => ({ ...current, [p.slug]: e.target.value.replace(/\D/g, '').slice(0, 8) }))} style={field} placeholder="4, 6 or 8 digits" /></label><label style={muted}>GST rate (%)<input type="number" min="0" max="28" step="0.01" value={gstDrafts[p.slug] ?? p.gst_rate ?? ''} onChange={e => setGstDrafts(current => ({ ...current, [p.slug]: e.target.value }))} style={field} placeholder="As per HSN" /></label></div><button onClick={() => { const hsn = hsnDrafts[p.slug] ?? p.hsn_code ?? ''; const rate = gstDrafts[p.slug] ?? p.gst_rate ?? ''; if (!isValidHsnCode(hsn) || !isValidGstRate(rate)) { setMessage('❌ Enter a 4, 6 or 8 digit HSN code and an applicable Indian GST rate.'); return; } saveStock({ ...p, hsn_code: hsn, gst_rate: Number(rate) }); }} disabled={busy} style={{ ...primary, marginTop: 8 }}>Save HSN & GST</button>
            <div style={{ marginTop: 12 }}><ProductImageManager slug={p.slug}  initialImages={p.image_urls?.length ? p.image_urls : (p.image_url ? [p.image_url] : [])} onUploaded={() => loadProducts(productPage, categoryFilter === 'All' ? null : categoryFilter, productSearch)} /><button onClick={() => deleteProduct(p)} disabled={busy} style={{ ...primary, background: '#fff0f0', marginTop: 9 }}>Archive product</button></div></div>)}</div>{renderProductPagination(categoryFilter === 'All' ? null : categoryFilter, productSearch)}</div>}

          {active === 'Categories' && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 12 }}>{CATEGORIES.map(c => <div key={c} style={panel}><div style={muted}>CATEGORY</div><h2>{c}</h2><div style={{ fontSize: 28, fontWeight: 900 }}>{categoryCounts ? Number(categoryCounts[c] || 0).toLocaleString('en-IN') : '—'}</div><div style={muted}>Active products</div><button style={{ ...primary, marginTop: 12 }} onClick={() => { setCategoryFilter(c); setActive('Inventory'); setProductSearchInput(''); loadProducts(1, c, ''); }}>View stock</button></div>)}</div>}

          {active === 'Customers' && <div style={panel}>
            <h3 style={{ marginTop: 0 }}>Registered customers · {customerTotal}</h3>
            <p style={muted}>Customer accounts created on the LOOPER LEAP website.</p>
            <form onSubmit={(event) => { event.preventDefault(); setCustomerPage(1); setCustomerSearch(customerSearchInput.trim()); }} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: 8, alignItems: 'end', marginBottom: 14 }}>
              <label style={muted}>Search name, email or mobile<input value={customerSearchInput} maxLength={100} onChange={event => setCustomerSearchInput(event.target.value)} placeholder="Search customers" style={field} /></label>
              <label style={muted}>Sort by<select value={customerSortBy} onChange={event => { setCustomerPage(1); setCustomerSortBy(event.target.value); }} style={field}><option value="created_at">Date joined</option><option value="name">Name</option><option value="email">Email</option></select></label>
              <label style={muted}>Direction<select value={customerSortDirection} onChange={event => { setCustomerPage(1); setCustomerSortDirection(event.target.value); }} style={field}><option value="desc">Newest / Z–A</option><option value="asc">Oldest / A–Z</option></select></label>
              <label style={muted}>Email status<select value={customerEmailStatus} onChange={event => { setCustomerPage(1); setCustomerEmailStatus(event.target.value); }} style={field}><option value="all">All</option><option value="verified">Verified</option><option value="pending">Pending</option></select></label>
              <label style={muted}>Rows<select value={customerPageSize} onChange={event => { setCustomerPage(1); setCustomerPageSize(Number(event.target.value)); }} style={field}><option value={10}>10</option><option value={25}>25</option><option value={50}>50</option><option value={100}>100</option></select></label>
              <button type="submit" style={primary} disabled={customerLoading}>Search</button>
            </form>
            {customerLoading ? <p>Loading customer accounts…</p> : registeredCustomers.map((c) => <div key={c.id} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 8, padding: 12, borderTop: '1px solid #edf1f5' }}>
              <b>{c.name || 'Name not provided'}</b><span style={muted}>{c.email || 'No email'}</span><span style={muted}>{c.phone || 'Mobile not provided'}</span><span style={muted}>Joined: {c.created_at ? new Date(c.created_at).toLocaleDateString('en-IN') : '—'}</span><span style={{ ...muted, color: c.email_confirmed_at ? '#087a48' : '#a16207' }}>{c.email_confirmed_at ? 'Email verified' : 'Email pending verification'}</span>
            </div>)}
            {!customerLoading && !registeredCustomers.length && <p style={muted}>No registered customer accounts match this search.</p>}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 14, paddingTop: 12, borderTop: '1px solid #edf1f5' }}>
              <span style={muted}>Page {customerPage} of {Math.max(1, customerTotalPages)} · {customerTotal} customer(s)</span>
              <div style={{ display: 'flex', gap: 8 }}><button type="button" style={primary} disabled={customerLoading || customerPage <= 1} onClick={() => setCustomerPage(page => Math.max(1, page - 1))}>Previous</button><button type="button" style={primary} disabled={customerLoading || customerPage >= customerTotalPages} onClick={() => setCustomerPage(page => Math.min(customerTotalPages, page + 1))}>Next</button></div>
            </div>
          </div>}

          {active === 'Payments' && <div style={panel}><h3 style={{ marginTop: 0 }}>Payment overview</h3><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', gap: 12 }}>{card('Recorded order value', money(totalSales), 'Excluding cancelled orders')}{card('COD orders', orders.filter(o => (o.payment_method || 'COD') === 'COD').length, 'Cash on Delivery')}{card('Online payment orders', orders.filter(o => o.payment_method === 'ONLINE').length, 'Razorpay source added; sandbox and migration pending')}</div><p style={muted}>COD order creation is available. Razorpay checkout, signature verification, webhook and stock-reservation code are present, but online payments remain unavailable until the reviewed database migration and merchant sandbox tests are completed. No live payment settings have been enabled.</p></div>}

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
