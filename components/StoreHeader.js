'use client';

import { useState } from 'react';
import Link from 'next/link';
import BrandWordmark from '@/components/BrandWordmark';

const departments = [
  { name: 'Baby', href: '/shop?category=Baby', links: ['Tops', 'T-Shirts', 'Bottoms', 'Sets', 'Rompers', 'Bodysuits', 'Nightwear'] },
  { name: 'Boys', href: '/shop?category=Boys', links: ['T-Shirts', 'Shirts', 'Bottoms', 'Shorts', 'Sets', 'Nightwear'] },
  { name: 'Girls', href: '/shop?category=Girls', links: ['Tops', 'Dresses', 'Bottoms', 'Sets', 'Leggings', 'Nightwear'] },
  { name: 'Maternity', href: '/shop?category=Maternity', links: ['Tops', 'Bottoms', 'Dresses', 'Co-ord Sets', 'Nightwear'] },
];

export default function StoreHeader() {
  const [openMenu, setOpenMenu] = useState('');
  const [search, setSearch] = useState('');
  return (
    <>
      <div className="ll-announcement"><span>WELCOME TO OUR WORLD</span><b>•</b><span>EVERYDAY COMFORT, THOUGHTFULLY MADE</span></div>
      <header className="ll-header ll-retail-header">
        <button className="ll-mobile-menu" type="button" aria-label="Open categories" aria-expanded={openMenu === 'mobile'} onClick={() => setOpenMenu(openMenu === 'mobile' ? '' : 'mobile')}>☰</button>
        <Link className="ll-wordmark ll-header-brand" href="/"><BrandWordmark /></Link>
        <nav className="ll-primary-nav" aria-label="Main navigation">
          {departments.map((item) => <button key={item.name} type="button" className={openMenu === item.name ? 'active' : ''} onClick={() => setOpenMenu(openMenu === item.name ? '' : item.name)}>{item.name}<span>⌄</span></button>)}
          <Link href="/shop?sort=newest">NEW IN</Link>
          <Link href="/shop?collection=trending">TRENDING</Link>
          <Link href="/shop?sale=true">SALE</Link>
        </nav>
        <form className="ll-header-search" action="/shop" method="GET" role="search">
          <label className="ll-visually-hidden" htmlFor="ll-header-search-input">Search products</label>
          <input id="ll-header-search-input" type="search" name="search" value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search clothing, styles and more" autoComplete="off" />
          <button type="submit" aria-label="Submit product search">⌕</button>
        </form>
        <div className="ll-header-actions ll-header-tools">
          <Link href="/wishlist" aria-label="Wishlist">♡ <span className="ll-action-label">WISHLIST</span></Link>
          <Link href="/account">♙ <span className="ll-action-label">ACCOUNT / LOGIN</span></Link>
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
