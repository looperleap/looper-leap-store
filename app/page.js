import Link from 'next/link';
import { getProducts } from '@/lib/data';
import StoreHeader from '@/components/StoreHeader';

export const dynamic = 'force-dynamic';

const departments = [
  { name: 'Baby', href: '/shop?category=Baby', note: 'SOFTNESS FOR LITTLE ONES', tone: 'baby' },
  { name: 'Boys', href: '/shop?category=Boys', note: 'EVERYDAY STYLE, MADE TO MOVE', tone: 'boys' },
  { name: 'Girls', href: '/shop?category=Girls', note: 'PLAYFUL EVERYDAY FAVOURITES', tone: 'girls' },
  { name: 'Maternity', href: '/shop?category=Maternity', note: 'COMFORT FOR EVERY MOMENT', tone: 'maternity' },
];

export default async function Home() {
  const products = await getProducts();
  return (
    <main className="ll-home ll-department-home">
      <StoreHeader />
      <section className="ll-entry-grid" aria-label="Shop LOOPER LEAP collections">
        {departments.map((department, index) => {
          const product = products.find((item) => item.category === department.name && (item.image_urls?.length || item.image_url));
          const image = product?.image_urls?.[0] || product?.image_url;
          return (
            <Link href={department.href} className="ll-entry-card" key={department.name}>
              <div className="ll-entry-photo">
                {image ? <img src={image} alt={department.name + ' clothing collection'} /> : <div className={'ll-entry-placeholder ll-entry-' + department.tone}><span>0{index + 1}</span><strong>{department.name}</strong><small>LOOPER LEAP COLLECTION</small></div>}
                <div className="ll-entry-shade" />
                <div className="ll-entry-caption"><small>SHOP</small><h1>{department.name.toUpperCase()}</h1></div>
                <span className="ll-entry-arrow" aria-hidden="true">↗</span>
              </div>
              <div className="ll-entry-meta"><span>{department.note}</span><b>EXPLORE COLLECTION ↗</b></div>
            </Link>
          );
        })}
      </section>
      <footer className="ll-directory-footer">
        <div className="ll-footer-top">
          <div className="ll-footer-signup"><span className="ll-footer-kicker">THE LOOPER LEAP LETTER</span><h2>Little updates.<br/><em>Lovely everyday style.</em></h2><p>Discover new collections, product stories and updates from LOOPER LEAP.</p><Link href="/shop" className="ll-footer-cta">EXPLORE THE COLLECTIONS ↗</Link></div>
          <div className="ll-footer-brand-panel"><Link className="ll-footer-wordmark" href="/"><img className="ll-footer-neon-wordmark" src="/brand/looper-leap-neon-wordmark.webp" alt="LOOPER LEAP" /></Link><p>THE LEADER OF ELITE.</p><small>EVERYDAY COMFORT, THOUGHTFULLY MADE.</small></div>
        </div>
        <div className="ll-footer-directory">
          <div><h3>SHOP</h3>{departments.map(item => <Link key={item.name} href={item.href}>{item.name}</Link>)}<Link href="/shop">Shop all</Link></div>
          <div><h3>EXPLORE</h3><Link href="/shop?sort=newest">New arrivals</Link><Link href="/shop?collection=trending">Featured styles</Link><Link href="/shop?sale=true">Offers</Link></div>
          <div><h3>ABOUT LOOPER LEAP</h3><Link href="/contact">Our story & contact</Link><Link href="/contact">Get in touch</Link></div>
          <div><h3>HELP</h3><Link href="/contact">Contact us</Link><Link href="/policies/returns">Shipping information</Link><Link href="/policies/returns">Returns & exchanges</Link><Link href="/account">My account</Link></div>
        </div>
        <div className="ll-footer-bottom"><Link href="/" className="ll-footer-bottom-brand"><img src="/brand/looper-leap-neon-wordmark.webp" alt="LOOPER LEAP" /></Link><span>© {new Date().getFullYear()} LOOPER LEAP. ALL RIGHTS RESERVED.</span><div><Link href="/policies/returns">PRIVACY & POLICIES</Link><Link href="/policies/returns">TERMS & CONDITIONS</Link></div></div>
      </footer>
    </main>
  );
}
