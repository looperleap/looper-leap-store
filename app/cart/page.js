'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import StoreHeader from '@/components/StoreHeader';
import BrandWordmark from '@/components/BrandWordmark';

export default function Cart() {
  const [items, setItems] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [country, setCountry] = useState('IN');

  useEffect(() => {
    const match = document.cookie.match(/(?:^|; )ll-country=([^;]+)/);
    if (match && ['IN', 'AE', 'SA'].includes(decodeURIComponent(match[1]))) setCountry(decodeURIComponent(match[1]));
    const syncCountry = () => {
      const current = document.cookie.match(/(?:^|; )ll-country=([^;]+)/);
      setCountry(current && ['IN', 'AE', 'SA'].includes(decodeURIComponent(current[1])) ? decodeURIComponent(current[1]) : 'IN');
    };
    window.addEventListener('ll-country-change', syncCountry);
    try {
      const saved = JSON.parse(localStorage.getItem('looper-cart') || '[]');
      setItems(Array.isArray(saved) ? saved : []);
    } catch { setItems([]); }
    setLoaded(true);
    return () => window.removeEventListener('ll-country-change', syncCountry);
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem('looper-cart', JSON.stringify(items));
  }, [items, loaded]);

  const updateQuantity = (index, change) => setItems(current => current.map((item, i) =>
    i === index ? { ...item, quantity: Math.min(20, Math.max(1, Number(item.quantity || 1) + change)) } : item
  ));
  const removeItem = index => setItems(current => current.filter((_, i) => i !== index));
  const currency = { IN: { symbol: '₹', locale: 'en-IN' }, AE: { symbol: 'AED ', locale: 'en-AE' }, SA: { symbol: 'SAR ', locale: 'en-SA' } }[country] || { symbol: '₹', locale: 'en-IN' };
  const itemPrice = item => {
    if (country === 'IN') return Number(item.sale_price || item.mrp || 0);
    const market = item.country_pricing?.[country];
    if (!market || market.enabled !== true || !Number(market.sale_price || market.mrp)) return null;
    return Number(market.sale_price || market.mrp);
  };
  const pricesAvailable = items.every(item => itemPrice(item) !== null);
  const total = pricesAvailable ? items.reduce((sum, item) => sum + itemPrice(item) * Number(item.quantity || 1), 0) : null;
  const formatMoney = value => currency.symbol + Number(value || 0).toLocaleString(currency.locale, { maximumFractionDigits: 2 });
  const count = items.reduce((sum, item) => sum + Number(item.quantity || 1), 0);

  if (!loaded) return <main className="ll-storefront ll-cart-page"><p className="ll-cart-loading">Loading shopping bag…</p></main>;

  return (
    <main className="ll-storefront ll-cart-page">
      <StoreHeader />
      <section className="ll-cart-content">
        <div className="ll-cart-heading"><p className="ll-eyebrow">YOUR LOOPER LEAP SELECTION</p><h1>Shopping Bag</h1><p>{count} {count === 1 ? 'ITEM' : 'ITEMS'} IN YOUR BAG</p></div>
        {items.length === 0 ? (
          <div className="ll-cart-empty"><p className="ll-eyebrow">NOTHING SELECTED YET</p><h2>Your bag is waiting.</h2><p>Explore the collection and find something made for everyday comfort.</p><Link href="/shop" className="ll-matte-button">EXPLORE THE COLLECTION ↗</Link></div>
        ) : (
          <div className="ll-cart-layout">
            <div className="ll-cart-items">
              {items.map((item, index) => (
                <article className="ll-cart-item" key={String(item.id || item.slug || item.name) + '-' + index}>
                  <div className="ll-cart-image">{item.image_url ? <img src={item.image_url} alt={item.name} /> : <span>LOOPER LEAP</span>}</div>
                  <div className="ll-cart-item-info">
                    <p className="ll-eyebrow">LOOPER LEAP</p><h2>{item.name}</h2>
                    <p className="ll-cart-size">SIZE: <strong>{item.size || 'Free Size'}</strong></p>
                    <p className="ll-cart-unit-price">{itemPrice(item) === null ? 'International price coming soon' : formatMoney(itemPrice(item))} <span> / UNIT</span></p>
                    <div className="ll-cart-item-controls"><div className="ll-quantity-control"><button type="button" onClick={() => updateQuantity(index, -1)} aria-label="Decrease quantity">−</button><span>{item.quantity || 1}</span><button type="button" onClick={() => updateQuantity(index, 1)} aria-label="Increase quantity">+</button></div><button className="ll-cart-remove" type="button" onClick={() => removeItem(index)}>REMOVE</button></div>
                  </div>
                  <strong className="ll-cart-line-total">{itemPrice(item) === null ? '—' : formatMoney(itemPrice(item) * Number(item.quantity || 1))}</strong>
                </article>
              ))}
              <Link className="ll-cart-continue" href="/shop">← CONTINUE SHOPPING</Link>
            </div>
            <aside className="ll-cart-summary"><p className="ll-eyebrow">ORDER SUMMARY</p><div><span>Items</span><strong>{count}</strong></div><div><span>Subtotal</span><strong>{total === null ? 'Price unavailable' : formatMoney(total)}</strong></div><div className="ll-cart-total"><span>TOTAL</span><strong>{total === null ? 'Price unavailable' : formatMoney(total)}</strong></div>{country === 'IN' ? <><p className="ll-cart-cod-note">Delivery and final order confirmation are shown at checkout.</p><Link href="/checkout" className="ll-matte-button">PROCEED TO CHECKOUT ↗</Link></> : <p className="ll-cart-cod-note">International checkout is not open yet. Switch your country to India to place a domestic order. Prices are shown only where a market price has been configured.</p>}</aside>
          </div>
        )}
      </section>
      <footer className="ll-store-footer"><Link href="/" className="ll-store-footer-logo"><BrandWordmark /></Link><p>THE LEADER OF ELITE.</p><div><Link href="/shop">SHOP</Link><Link href="/account">ACCOUNT</Link><Link href="/cart">SHOPPING BAG</Link></div><small>© {new Date().getFullYear()} LOOPER LEAP. ALL RIGHTS RESERVED.</small></footer>
    </main>
  );
}
