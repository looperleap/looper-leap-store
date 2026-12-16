'use client';

import { useEffect, useState } from 'react';

const COUNTRIES = {
  IN: { currency: 'INR', locale: 'en-IN', symbol: '₹', label: 'India' },
  AE: { currency: 'AED', locale: 'en-AE', symbol: 'AED ', label: 'UAE' },
  SA: { currency: 'SAR', locale: 'en-SA', symbol: 'SAR ', label: 'Saudi Arabia' }
};

function readCountry() {
  if (typeof document === 'undefined') return 'IN';
  const match = document.cookie.match(/(?:^|; )ll-country=([^;]+)/);
  return match && COUNTRIES[decodeURIComponent(match[1])] ? decodeURIComponent(match[1]) : 'IN';
}

export function getStoreCountry() {
  return readCountry();
}

export default function CountryPrice({ product, className = '' }) {
  const [country, setCountry] = useState('IN');
  useEffect(() => {
    const sync = () => setCountry(readCountry());
    sync();
    window.addEventListener('ll-country-change', sync);
    return () => window.removeEventListener('ll-country-change', sync);
  }, []);

  const config = COUNTRIES[country] || COUNTRIES.IN;
  const local = product.country_pricing?.[country];
  if (country !== 'IN' && (!local || local.enabled !== true || !Number(local.sale_price ?? local.mrp))) {
    return <span className={className}>International price coming soon</span>;
  }
  const price = Number(country === 'IN' ? (product.sale_price || product.mrp || 0) : (local.sale_price || local.mrp || 0));
  const mrp = Number(country === 'IN' ? (product.mrp || price) : (local.mrp || price));
  const formatted = new Intl.NumberFormat(config.locale, { maximumFractionDigits: 2 }).format(price);
  const original = new Intl.NumberFormat(config.locale, { maximumFractionDigits: 2 }).format(mrp);
  return <span className={className}>{config.symbol}{formatted}{mrp > price ? <del className="ll-country-price-mrp"> {config.symbol}{original}</del> : null}</span>;
}
