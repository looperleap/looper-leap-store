import Link from 'next/link';
import { getProducts } from '@/lib/data';
import ProductCard from '@/components/ProductCard';

export const dynamic = 'force-dynamic';

const departments = [
  { name: 'Baby', note: 'Soft starts & tiny wonders', href: '/shop?category=Baby', image: 'https://www.atoddlerthing.com/cdn/shop/files/35_9f69fcc2-8df9-4143-b600-0c58da5e2f4e.png?v=1744893266', tone: 'rose' },
  { name: 'Girls', note: 'Colourful days, lovely details', href: '/shop?category=Girls', image: 'https://liandli.in/cdn/shop/files/LIEWG114_1_-min_800x.jpg?v=1695201528', tone: 'lavender' },
  { name: 'Boys', note: 'Ready for every little adventure', href: '/shop?category=Boys', image: 'https://www.jeyachandran.com/cdn/shop/files/8_d01e9f69-9358-41d5-aa38-0974485e5a73.jpg?v=1763987312&width=1946', tone: 'blue' },
  { name: 'Maternity', note: 'Comfort for your changing days', href: '/shop?category=Maternity', image: 'https://i.zoomtventertainment.com/media/sneha1.png', tone: 'sage' },
];
const categories = ['Frocks & Dresses', 'Tops & T-shirts', 'Shirts', 'Pants & Jeans', 'Shorts', 'Ethnic Wear', 'Nightwear', 'Winter Wear', 'Party Wear', 'Matching Sets'];

export default async function Home() {
  const products = await getProducts();
  const featured = products.filter((product) => product.is_featured).slice(0, 4);
  return (
    <main className="ll-home">
      <div className="ll-announcement"><span>Complimentary care in every little detail</span><b>✦</b><span>Thoughtful everyday comfort · LOOPER LEAP</span></div>
      <header className="ll-header">
        <Link className="ll-wordmark" href="/">LOOPER <span>LEAP</span><i>®</i></Link>
        <nav aria-label="Main navigation"><Link href="/shop">Shop all</Link><Link href="/shop?category=Baby">Baby</Link><Link href="/shop?category=Girls">Girls</Link><Link href="/shop?category=Boys">Boys</Link><Link href="/shop?category=Maternity">Maternity</Link></nav>
        <div className="ll-header-actions"><Link href="/account">Account</Link><Link className="ll-bag" href="/cart">Bag <span>↗</span></Link></div>
      </header>

      <section className="ll-hero">
        <div className="ll-hero-copy">
          <div className="ll-overline"><span /> THE LITTLE THINGS, BEAUTIFULLY MADE</div>
          <h1>Made for little<br/><em>moments that</em><br/>mean everything.</h1>
          <p>Joyful clothes for growing days. Thoughtful fabrics, playful colour and comfort they can move in.</p>
          <div className="ll-hero-actions"><Link className="ll-primary" href="/shop">Explore the collection <span>↗</span></Link><Link className="ll-underlink" href="/shop?category=Baby">Shop baby essentials</Link></div>
          <div className="ll-trust"><span>♡ Gentle everyday comfort</span><span>✦ Made for little adventures</span></div>
        </div>
        <div className="ll-hero-visual">
          <div className="ll-photo-frame"><img src="https://www.minimaana.com/cdn/shop/articles/DSC_5469_4096x2724.jpg?v=1732729653" alt="Little girl wearing a colourful kids dress" /></div>
          <div className="ll-orbit ll-orbit-one" /><div className="ll-orbit ll-orbit-two" />
          <div className="ll-gold-seal"><small>THE</small><strong>LOOPER<br/>LEAP</strong><small>PLAY EDITION</small><span>✦</span></div>
          <div className="ll-image-caption">LITTLE STYLE. <b>BIG SMILE.</b></div>
        </div>
        <div className="ll-hero-index">01 / THE EVERYDAY EDIT</div>
      </section>

      <section className="ll-departments">
        <div className="ll-section-head"><div><span className="ll-overline">A WORLD OF LITTLE POSSIBILITIES</span><h2>Find their <em>happy place.</em></h2></div><Link href="/shop">Discover all departments ↗</Link></div>
        <div className="ll-department-grid">{departments.map((item, index) => <Link href={item.href} key={item.name} className={'ll-department ll-'+item.tone}><div className="ll-dept-image"><img src={item.image} alt={item.name + " clothing collection"} loading="lazy"/><span className="ll-dept-number">0{index+1}</span><span className="ll-dept-arrow">↗</span></div><div className="ll-dept-copy"><div><h3>{item.name}</h3><p>{item.note}</p></div><span>EXPLORE</span></div></Link>)}</div>
      </section>

      <section className="ll-category-band"><div><span className="ll-overline">THE LITTLE WARDROBE</span><h2>Everyday favourites,<br/><em>one lovely layer at a time.</em></h2></div><div className="ll-category-pills">{categories.map((category) => <Link href={'/shop?category='+encodeURIComponent(category)} key={category}>{category}<span>↗</span></Link>)}</div></section>

      <section className="ll-featured"><div className="ll-section-head"><div><span className="ll-overline">LOVED FOR A REASON</span><h2>Little <em>favourites.</em></h2></div><Link href="/shop">Shop all pieces ↗</Link></div>{featured.length ? <div className="ll-product-grid">{featured.map((product) => <ProductCard key={product.id} product={product}/>)}</div> : <div className="ll-empty-products"><span>✦</span><h3>Lovely things are on their way.</h3><p>Our newest little favourites will appear here soon.</p><Link href="/shop">Explore the shop ↗</Link></div>}</section>

      <section className="ll-promise"><div className="ll-promise-mark">LL</div><div><span className="ll-overline">A LITTLE MORE LOVE IN EVERY DETAIL</span><h2>Made for movement.<br/><em>Remembered for moments.</em></h2></div><p>From first steps to big leaps, discover pieces made to feel as good as they look.</p><Link href="/shop" className="ll-primary">Shop LOOPER LEAP ↗</Link></section>
      <footer className="ll-footer">
        <div className="ll-footer-brand"><Link className="ll-wordmark" href="/">LOOPER <span>LEAP</span><i>®</i></Link><p>LITTLE STYLE. BIG SMILE.</p><small>JOYFUL CLOTHING FOR LITTLE LEAPS.</small></div>
        <div className="ll-footer-column"><h3>SHOP</h3><Link href="/shop">SHOP ALL</Link><Link href="/shop?category=Baby">BABY</Link><Link href="/shop?category=Girls">GIRLS</Link><Link href="/shop?category=Boys">BOYS</Link><Link href="/shop?category=Maternity">MATERNITY</Link></div>
        <div className="ll-footer-column"><h3>HELP & SUPPORT</h3><Link href="/contact">CUSTOMER SUPPORT</Link><Link href="/policies/returns">RETURNS & EXCHANGES</Link><Link href="/policies/returns">SHIPPING & DELIVERY</Link><Link href="/contact">CONTACT US</Link></div>
        <div className="ll-footer-column"><h3>MY ACCOUNT</h3><Link href="/account">ACCOUNT LOGIN</Link><Link href="/account">MY ORDERS</Link><Link href="/cart">SHOPPING BAG</Link><Link href="/admin">ADMIN LOGIN</Link></div>
        <small className="ll-footer-copy">© {new Date().getFullYear()} LOOPER LEAP. MADE FOR LITTLE MOMENTS.</small>
      </footer>
    </main>
  );
}
