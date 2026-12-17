'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import BrandWordmark from '@/components/BrandWordmark';

const departments = [
  { name: 'Nightwear', href: '/shop?style=Nightwear', links: ['Pyjama Sets', 'Night Suits', 'Sleepwear'] },
  { name: 'Baby', href: '/shop?category=Baby', links: ['Tops', 'T-Shirts', 'Bottoms', 'Sets', 'Rompers', 'Bodysuits', 'Nightwear'] },
  { name: 'Boys', href: '/shop?category=Boys', links: ['T-Shirts', 'Shirts', 'Bottoms', 'Shorts', 'Sets', 'Nightwear'] },
  { name: 'Girls', href: '/shop?category=Girls', links: ['Tops', 'Dresses', 'Bottoms', 'Sets', 'Leggings', 'Nightwear'] },
  { name: 'Maternity', href: '/shop?category=Maternity', links: ['Tops', 'Bottoms', 'Dresses', 'Co-ord Sets', 'Nightwear'] },
];

export default function StoreHeader() {
  const [openMenu, setOpenMenu] = useState('');
  const [country, setCountry] = useState('IN');

  useEffect(() => {
    const match = document.cookie.match(/(?:^|; )ll-country=([^;]+)/);
    if (match && ['IN', 'AE', 'SA'].includes(decodeURIComponent(match[1]))) setCountry(decodeURIComponent(match[1]));
  }, []);

  function changeCountry(event) {
    const next = event.target.value;
    setCountry(next);
    document.cookie = 'll-country=' + next + '; path=/; max-age=31536000; samesite=lax';
    window.dispatchEvent(new Event('ll-country-change'));
  }
  return (
    <>
      <div className="ll-announcement"><span>WELCOME TO OUR WORLD</span><b>•</b><span>EVERYDAY COMFORT, THOUGHTFULLY MADE</span></div>
      <header className="ll-header ll-retail-header">
        <button className="ll-mobile-menu" type="button" aria-label="Open categories" onClick={() => setOpenMenu(openMenu === 'mobile' ? '' : 'mobile')}>☰</button>
        <Link className="ll-wordmark" href="/"><BrandWordmark /></Link>
        <label className="ll-country-switch" aria-label="Choose shopping country">
          <span>SHIP TO</span>
          <select value={country} onChange={changeCountry} aria-label="Shopping country">
            <option value="IN">🇮🇳 India</option>
            <option value="SA">🇸🇦 Saudi Arabia</option>
            <option value="AE">🇦🇪 UAE</option>
          </select>
        </label>
        <nav aria-label="Main navigation">
          {departments.map((item) => <button key={item.name} type="button" className={openMenu === item.name ? 'active' : ''} onClick={() => setOpenMenu(openMenu === item.name ? '' : item.name)}>{item.name}<span>⌄</span></button>)}
          <Link href="/shop?sort=newest">NEW IN</Link>
          <Link href="/shop?collection=trending">TRENDING</Link>
          <Link href="/shop?sale=true">SALE</Link>
        </nav>
        <div className="ll-header-actions">
          <Link href="/shop" aria-label="Search products">⌕ <span className="ll-action-label">SEARCH</span></Link>
          <Link href="/account">♙ <span className="ll-action-label">ACCOUNT / LOGIN</span></Link>
          <Link href="/wishlist" aria-label="Wishlist">♡ <span className="ll-action-label">WISHLIST</span></Link>
          <Link className="ll-bag" href="/cart">BAG ↗</Link>
        </div>
        {openMenu && openMenu !== 'mobile' && <div className="ll-mega-menu">
          <div className="ll-mega-intro"><small>EXPLORE LOOPER LEAP</small><h2>{openMenu}<br/><em>COLLECTION</em></h2><Link href={departments.find(x => x.name === openMenu)?.href || '/shop'} onClick={() => setOpenMenu('')}>SHOP ALL {openMenu.toUpperCase()} ↗</Link></div>
          <div className="ll-mega-links"><small>SHOP BY STYLE</small>{departments.find(x => x.name === openMenu)?.links.map((label) => <Link key={label} href={'/shop?category='+openMenu+'&style='+encodeURIComponent(label)} onClick={() => setOpenMenu('')}>{label} <span>↗</span></Link>)}</div>
          <div className="ll-mega-feature"><b>MADE FOR EVERY LITTLE LEAP</b><p>Soft everyday styles, thoughtfully made for comfort.</p><Link href={departments.find(x => x.name === openMenu)?.href || '/shop'} onClick={() => setOpenMenu('')}>DISCOVER THE EDIT ↗</Link></div>
          <button className="ll-mega-close" type="button" aria-label="Close menu" onClick={() => setOpenMenu('')}>×</button>
        </div>}
        {openMenu === 'mobile' && <div className="ll-mobile-drawer">
          {departments.map(item => <div key={item.name}><Link href={item.href}>{item.name} ↗</Link><div>{item.links.slice(0,4).map(label => <Link key={label} href={'/shop?category='+item.name+'&style='+encodeURIComponent(label)}>{label}</Link>)}</div></div>)}
          <Link href="/shop?sort=newest">NEW IN</Link><Link href="/shop?collection=trending">TRENDING</Link><Link href="/shop?sale=true">SALE</Link>
        </div>}
      </header>
      {openMenu && <button className="ll-menu-backdrop" aria-label="Close categories menu" onClick={() => setOpenMenu('')} />}
    </>
  );
}
