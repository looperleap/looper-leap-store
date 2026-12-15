import Link from 'next/link';
import { getProducts } from '@/lib/data';
import ProductCard from '@/components/ProductCard';

export const dynamic = 'force-dynamic';

const departments = [
  { name: 'Baby', note: 'Soft starts & tiny wonders', href: '/shop?category=Baby', image: 'https://cdn.shopify.com/s/files/1/0663/9887/9909/files/MERINO_KNIT_CARDIGAN_Thyme-Web-hover.jpg?height=1250&width=1250', tone: 'rose' },
  { name: 'Girls', note: 'Colourful days, lovely details', href: '/shop?category=Girls', image: 'https://images.unsplash.com/photo-1759313560222-b73784cd42f6?auto=format&fit=crop&w=1200&q=85', tone: 'lavender' },
  { name: 'Boys', note: 'Ready for every little adventure', href: '/shop?category=Boys', image: 'https://images.unsplash.com/photo-1759313560181-de61e7235355?auto=format&fit=crop&w=1200&q=85', tone: 'blue' },
  { name: 'Maternity', note: 'Comfort for your changing days', href: '/shop?category=Maternity', image: 'https://images.unsplash.com/photo-1753197273965-b937f6eae799?auto=format&fit=crop&w=1200&q=85', tone: 'sage' },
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
          <div className="ll-photo-frame"><img src="https://images.unsplash.com/photo-1759313560222-b73784cd42f6?auto=format&fit=crop&w=1400&q=90" alt="Little girl wearing a colourful kids dress" /></div>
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
      <footer className="ll-footer"><Link className="ll-wordmark" href="/">LOOPER <span>LEAP</span><i>®</i></Link><p>Little style. Big smile.</p><div><Link href="/policies/returns">Returns</Link><Link href="/contact">Contact</Link><Link href="/account">My account</Link><Link href="/admin">Admin</Link></div><small>© {new Date().getFullYear()} LOOPER LEAP. Made for little moments.</small></footer>
    </main>
  );
}
