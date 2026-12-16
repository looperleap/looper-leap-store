import Link from 'next/link';
import { getProducts } from '@/lib/data';
import ProductCard from '@/components/ProductCard';
import StoreHeader from '@/components/StoreHeader';

export const dynamic = 'force-dynamic';

const departments = [
  { name: 'Baby', note: 'SOFT EVERYDAY ESSENTIALS', href: '/shop?category=Baby', tone: 'rose' },
  { name: 'Boys', note: 'READY FOR LITTLE ADVENTURES', href: '/shop?category=Boys', tone: 'blue' },
  { name: 'Girls', note: 'PLAYFUL STYLES FOR EVERY DAY', href: '/shop?category=Girls', tone: 'lavender' },
  { name: 'Maternity', note: 'COMFORT THROUGH EVERY MOMENT', href: '/shop?category=Maternity', tone: 'sage' },
];
const edits = ['Tops', 'T-Shirts', 'Bottoms', 'Sets', 'Dresses', 'Rompers', 'Nightwear', 'Co-ord Sets'];

export default async function Home() {
  const products = await getProducts();
  const featured = products.filter((product) => product.is_featured).slice(0, 4);
  const latest = products.slice(0, 4);
  const heroProduct = featured.find(p => p.image_url || p.image_urls?.length) || latest.find(p => p.image_url || p.image_urls?.length);
  const heroImage = heroProduct?.image_urls?.[0] || heroProduct?.image_url;
  return (
    <main className="ll-home">
      <StoreHeader />
      <section className="ll-hero ll-retail-hero">
        <div className="ll-hero-copy">
          <div className="ll-overline"><span /> THE LOOPER LEAP EVERYDAY EDIT</div>
          <h1>COMFORT<br/><em>IN EVERY</em><br/>LITTLE LEAP.</h1>
          <p>THOUGHTFULLY MADE EVERYDAY CLOTHING FOR BABIES, BOYS, GIRLS AND MUMS.</p>
          <div className="ll-hero-actions"><Link className="ll-primary" href="/shop">SHOP THE COLLECTION <span>↗</span></Link><Link className="ll-underlink" href="/shop?category=Baby">DISCOVER BABY</Link></div>
          <div className="ll-trust"><span>♡ COMFORT FIRST</span><span>✦ MADE FOR EVERYDAY</span></div>
        </div>
        <div className="ll-hero-visual">
          <div className="ll-photo-frame">{heroImage ? <img src={heroImage} alt={heroProduct?.name || 'LOOPER LEAP collection'} /> : <div className="ll-photo-placeholder"><span>LOOPER LEAP</span><b>THE EVERYDAY EDIT</b><small>YOUR PRODUCT PHOTOS WILL APPEAR HERE</small></div>}</div>
          <div className="ll-orbit ll-orbit-one" /><div className="ll-orbit ll-orbit-two" />
          <div className="ll-gold-seal"><small>THE</small><strong>LOOPER<br/>LEAP</strong><small>EVERYDAY EDIT</small><span>✦</span></div>
          <div className="ll-image-caption">LITTLE STYLE. <b>BIG SMILE.</b></div>
        </div>
        <div className="ll-hero-index">01 / THE EVERYDAY EDIT</div>
      </section>

      <section className="ll-departments">
        <div className="ll-section-head"><div><span className="ll-overline">SHOP YOUR WAY</span><h2>DISCOVER THE <em>COLLECTIONS.</em></h2></div><Link href="/shop">SHOP ALL ↗</Link></div>
        <div className="ll-department-grid">{departments.map((item, index) => {
          const product = products.find(p => p.category === item.name && (p.image_urls?.length || p.image_url));
          const image = product?.image_urls?.[0] || product?.image_url;
          return <Link href={item.href} key={item.name} className={'ll-department ll-'+item.tone}><div className="ll-dept-image">{image ? <img src={image} alt={item.name+' collection'} loading="lazy"/> : <div className="ll-dept-placeholder"><span>0{index+1}</span><b>{item.name}</b><small>COLLECTION</small></div>}<span className="ll-dept-number">0{index+1}</span><span className="ll-dept-arrow">↗</span></div><div className="ll-dept-copy"><div><h3>{item.name}</h3><p>{item.note}</p></div><span>EXPLORE</span></div></Link>;
        })}</div>
      </section>

      <section className="ll-category-band"><div><span className="ll-overline">THE LOOPER LEAP EDIT</span><h2>FIND YOUR<br/><em>EVERYDAY FAVOURITES.</em></h2></div><div className="ll-category-pills">{edits.map((item) => <Link href={'/shop?style='+encodeURIComponent(item)} key={item}>{item}<span>↗</span></Link>)}</div></section>

      <section className="ll-featured"><div className="ll-section-head"><div><span className="ll-overline">THE PIECES TO LOVE</span><h2>BEST <em>SELLERS.</em></h2></div><Link href="/shop?collection=trending">VIEW ALL ↗</Link></div>{featured.length ? <div className="ll-product-grid">{featured.map((product) => <ProductCard key={product.id} product={product}/>)}</div> : <div className="ll-empty-products"><span>✦</span><h3>NEW FAVOURITES ARE COMING.</h3><p>ADD YOUR PRODUCTS IN THE LOOPER LEAP ADMIN TO FEATURE THEM HERE.</p><Link href="/shop">EXPLORE THE SHOP ↗</Link></div>}</section>

      <section className="ll-promise"><div className="ll-promise-mark">LL</div><div><span className="ll-overline">THE LOOPER LEAP PROMISE</span><h2>MADE FOR PLAY.<br/><em>BUILT FOR COMFORT.</em></h2></div><p>EVERYDAY CLOTHING FOR BABY, BOYS, GIRLS AND MATERNITY.</p><Link href="/shop" className="ll-primary">SHOP LOOPER LEAP ↗</Link></section>
      <footer className="ll-footer">
        <div className="ll-footer-brand"><Link className="ll-wordmark" href="/">LOOPER <span>LEAP</span><i>®</i></Link><p>LITTLE STYLE. BIG SMILE.</p><small>THE LEADER OF ELITE.</small></div>
        <div className="ll-footer-column"><h3>SHOP</h3>{departments.map(d=><Link key={d.name} href={d.href}>{d.name.toUpperCase()}</Link>)}<Link href="/shop">SHOP ALL</Link></div>
        <div className="ll-footer-column"><h3>HELP & SUPPORT</h3><Link href="/contact">CUSTOMER SUPPORT</Link><Link href="/policies/returns">RETURNS & EXCHANGES</Link><Link href="/policies/returns">SHIPPING & DELIVERY</Link><Link href="/contact">CONTACT US</Link></div>
        <div className="ll-footer-column"><h3>MY ACCOUNT</h3><Link href="/account">ACCOUNT LOGIN</Link><Link href="/account">MY ORDERS</Link><Link href="/cart">SHOPPING BAG</Link></div>
        <small className="ll-footer-copy">© {new Date().getFullYear()} LOOPER LEAP. ALL RIGHTS RESERVED.</small>
      </footer>
    </main>
  );
}
