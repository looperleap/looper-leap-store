import Link from 'next/link';
import Image from 'next/image';
import { getProducts } from '@/lib/data';
import StoreHeader from '@/components/StoreHeader';
import NewsletterSignup from '@/components/NewsletterSignup';
import BrandWordmark from '@/components/BrandWordmark';
import ProductCard from '@/components/ProductCard';

export const dynamic = 'force-dynamic';

const departments = [
  { name: 'Baby', href: '/shop?category=Baby', note: 'SOFTNESS FOR LITTLE ONES', image: 'baby' },
  { name: 'Kids', href: '/shop?category=Kids', note: 'COMFORT FOR EVERY ADVENTURE', image: 'kids' },
  { name: 'Boys', href: '/shop?category=Boys', note: 'EVERYDAY STYLE, MADE TO MOVE', image: 'boys' },
  { name: 'Girls', href: '/shop?category=Girls', note: 'PLAYFUL EVERYDAY FAVOURITES', image: 'girls' },
  { name: 'Maternity', href: '/shop?category=Maternity', note: 'COMFORT THROUGH EVERY LITTLE CHANGE', image: 'maternity' }
];

function productText(product) {
  return [product.name, product.description, product.material, product.fabric, product.product_type, product.type, product.category,
    Array.isArray(product.tags) ? product.tags.join(' ') : product.tags].filter(Boolean).join(' ').toLowerCase();
}

export default async function Home() {
  const [products, featured, departmentProducts] = await Promise.all([
    getProducts({ pageSize: 24 }),
    getProducts({ featured: true, pageSize: 4 }),
    Promise.all(departments.map((department) => getProducts({ category: department.name, pageSize: 1 })))
  ]);
  const highlights = (featured.length ? featured : products).slice(0, 4);
  const heroProduct = highlights[0];
  const heroImage = heroProduct?.image_urls?.[0] || heroProduct?.image_url;

  return (
    <main className="ll-home ll-storefront ll-global-home">
      <StoreHeader />
      <section className="ll-global-hero">
        <div className="ll-global-hero-copy">
          <p className="ll-eyebrow">THE LITTLE EVERYDAY EDIT</p>
          <h1>Little comfort.<br /><em>Big personality.</em></h1>
          <p>Thoughtfully made everyday clothing for little ones. Discover soft essentials, playful sets and considered details from LOOPER LEAP.</p>
          <Link href="/shop" className="ll-global-hero-cta">EXPLORE THE COLLECTION <span>↗</span></Link>
          <div className="ll-global-hero-note"><span>THE LEADER OF ELITE</span><i /> EVERYDAY COMFORT, THOUGHTFULLY MADE</div>
        </div>
        <div className="ll-global-hero-art">
          <div className="ll-global-hero-frame">
            {heroImage ? <Image src={heroImage} alt={heroProduct.name + ' by LOOPER LEAP'} fill priority sizes="(max-width: 700px) 100vw, 50vw" /> : <span className="ll-global-hero-mark">LL</span>}
            <span className="ll-global-hero-caption">MADE FOR<br />LITTLE LEAPS</span>
          </div>
        </div>
      </section>

      <section className="ll-global-categories">
        <div className="ll-global-section-heading">
          <div><p className="ll-eyebrow">FIND THEIR FAVOURITES</p><h2>Shop by collection</h2></div>
          <Link href="/shop">VIEW ALL ↗</Link>
        </div>
        <div className="ll-global-category-grid">
          {departments.map((department, index) => {
            const product = departmentProducts[index]?.find((item) => item.image_urls?.length || item.image_url);
            const image = product?.image_urls?.[0] || product?.image_url;
            return <Link href={department.href} className="ll-global-category-card" key={department.name}>
              <div className={'ll-global-category-image ll-global-' + department.image}>
                {image ? <Image src={image} alt={department.name + ' clothing collection'} fill sizes="(max-width: 640px) 50vw, 25vw" loading="lazy" /> : <span>0{index + 1}</span>}
                <b>↗</b>
              </div>
              <div className="ll-global-category-meta"><strong>{department.name}</strong><span>{department.note}</span></div>
            </Link>;
          })}
        </div>
      </section>

      {highlights.length > 0 && <section className="ll-global-featured">
        <div className="ll-global-section-heading">
          <div><p className="ll-eyebrow">A LITTLE SOMETHING SPECIAL</p><h2>Featured favourites</h2></div>
          <Link href="/shop?collection=trending">SHOP ALL ↗</Link>
        </div>
        <div className="ll-product-grid">{highlights.map(product => <ProductCard key={product.id || product.slug} product={product} />)}</div>
      </section>}

      <section className="ll-global-promise">
        <p className="ll-eyebrow">THE LOOPER LEAP PROMISE</p>
        <h2>Comfort in every little detail.</h2>
        <p>Thoughtful fabric choices, easy-to-wear silhouettes and everyday styles made for growing little personalities.</p>
        <Link href="/shop" className="ll-global-hero-cta">DISCOVER LOOPER LEAP <span>↗</span></Link>
      </section>

      <footer className="ll-directory-footer">
        <div className="ll-footer-top">
          <div className="ll-footer-signup"><span className="ll-footer-kicker">THE LOOPER LEAP LETTER</span><h2>Little updates.<br/><em>Lovely everyday style.</em></h2><p>Discover new collections, product stories and updates from LOOPER LEAP.</p><NewsletterSignup /></div>
          <div className="ll-footer-brand-panel"><Link className="ll-footer-wordmark" href="/"><BrandWordmark /></Link><p>THE LEADER OF ELITE.</p><small>EVERYDAY COMFORT, THOUGHTFULLY MADE.</small></div>
        </div>
        <div className="ll-footer-directory">
          <div><h3>SHOP</h3>{departments.map(item => <Link key={item.name} href={item.href}>{item.name}</Link>)}<Link href="/shop">Shop all</Link></div>
          <div><h3>EXPLORE</h3><Link href="/shop?sort=newest">New arrivals</Link><Link href="/shop?collection=trending">Featured styles</Link><Link href="/shop?sale=true">Offers</Link></div>
          <div><h3>ABOUT LOOPER LEAP</h3><Link href="/contact">Our story & contact</Link><Link href="/contact">Get in touch</Link></div>
          <div><h3>HELP</h3><Link href="/contact">Contact us</Link><Link href="/policies/returns">Shipping information</Link><Link href="/policies/returns">Returns & exchanges</Link><Link href="/account">My account</Link></div>
        </div>
        <div className="ll-footer-bottom"><Link href="/" className="ll-footer-bottom-brand"><BrandWordmark /></Link><span>© {new Date().getFullYear()}. ALL RIGHTS RESERVED.</span><div><Link href="/policies/returns">PRIVACY & POLICIES</Link><Link href="/policies/returns">TERMS & CONDITIONS</Link></div></div>
      </footer>
    </main>
  );
}
