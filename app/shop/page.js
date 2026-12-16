import Link from 'next/link';
import { getProducts } from '@/lib/data';
import ProductCard from '@/components/ProductCard';
import StoreHeader from '@/components/StoreHeader';

export const dynamic = 'force-dynamic';

const departments = ['All', 'Baby', 'Girls', 'Boys', 'Maternity'];
const knitStyles = [
  'Knit Tops',
  'Knit T-Shirts',
  'Knit Dresses',
  'Knit Rompers',
  'Knit Cardigans',
  'Knit Sweaters',
  'Knit Pants',
  'Knit Shorts',
  'Knit Nightwear',
  'Knit Co-ord Sets'
];

const styleTerms = {
  'Knit Tops': ['top', 'tops'],
  'Knit T-Shirts': ['t-shirt', 'tshirt', 'tee'],
  'Knit Dresses': ['dress'],
  'Knit Rompers': ['romper', 'onesie'],
  'Knit Cardigans': ['cardigan'],
  'Knit Sweaters': ['sweater', 'pullover'],
  'Knit Pants': ['pant', 'pants', 'trouser', 'jogger'],
  'Knit Shorts': ['short'],
  'Knit Nightwear': ['nightwear', 'night suit', 'sleepwear', 'pyjama', 'pajama'],
  'Knit Co-ord Sets': ['co-ord', 'coord', 'co ord', 'set', 'combo'],
  'Tops': ['top', 'tops'], 'T-Shirts': ['t-shirt', 'tshirt', 'tee'],
  'Bottoms': ['pant', 'pants', 'trouser', 'jogger', 'legging', 'short'],
  'Sets': ['set', 'combo', 'co-ord', 'coord'], 'Dresses': ['dress'],
  'Rompers': ['romper', 'onesie'], 'Bodysuits': ['bodysuit', 'body suit'],
  'Shirts': ['shirt'], 'Shorts': ['short'], 'Leggings': ['legging'],
  'Co-ord Sets': ['co-ord', 'coord', 'co ord', 'set'], 'Nightwear': ['nightwear', 'night suit', 'sleepwear', 'pyjama', 'pajama']
};

function productSearchText(product) {
  return [
    product.name,
    product.description,
    product.material,
    product.fabric,
    product.product_type,
    product.type,
    product.category,
    Array.isArray(product.tags) ? product.tags.join(' ') : product.tags
  ].filter(Boolean).join(' ').toLowerCase();
}

function matchesCategory(product, category) {
  if (!category || category === 'All') return true;

  if (departments.includes(category)) {
    if (category === 'Girls' || category === 'Boys') {
      return product.category === category;
    }
    return product.category === category;
  }

  const terms = styleTerms[category];
  if (!terms) return false;
  const text = productSearchText(product);
  return terms.some((term) => text.includes(term));
}

export default async function Shop({ searchParams }) {
  const products = await getProducts();
  const category = searchParams?.category || 'All';
  const search = (searchParams?.search || '').trim().toLowerCase();
  const style = (searchParams?.style || '').trim();
  const sort = searchParams?.sort || 'newest';
  const collection = searchParams?.collection || '';
  const saleOnly = searchParams?.sale === 'true';

  const filteredProducts = products.filter((product) => {
    const matchesSelectedCategory = matchesCategory(product, category);
    const matchesSearch = !search || productSearchText(product).includes(search);
    const terms = styleTerms[style];
    const matchesStyle = !style || (!!terms && terms.some(term => productSearchText(product).includes(term)));
    const matchesCollection = collection !== 'trending' || product.is_featured;
    const matchesSale = !saleOnly || Number(product.mrp || 0) > Number(product.sale_price || 0);
    return matchesSelectedCategory && matchesSearch && matchesStyle && matchesCollection && matchesSale;
  }).sort((a,b) => {
    if (sort === 'price-low-high') return Number(a.sale_price || a.mrp || 0) - Number(b.sale_price || b.mrp || 0);
    if (sort === 'price-high-low') return Number(b.sale_price || b.mrp || 0) - Number(a.sale_price || a.mrp || 0);
    return new Date(b.created_at || 0) - new Date(a.created_at || 0);
  });

  const filterLink = (item) => {
    const params = new URLSearchParams();
    if (item !== 'All') params.set('category', item);
    if (search) params.set('search', search);
    const query = params.toString();
    return query ? `/shop?${query}` : '/shop';
  };

  return (
    <main className="kids-store">
      <StoreHeader />

      <section style={{
        textAlign: 'center',
        padding: '65px 20px',
        background: 'linear-gradient(120deg,#dff4ff,#fff0e9,#fff5c9)'
      }}>
        <span style={{fontWeight: 900, color: '#e99b36'}}>
          🧶 THE LITTLE KNITWEAR WORLD
        </span>
        <h1 style={{
          fontSize: 'clamp(35px,5vw,55px)',
          color: '#48a8ef',
          fontWeight: 1000,
          margin: '15px 0'
        }}>
          SHOP LITTLE KNITS 💛
        </h1>
        <p>SOFT, COLOURFUL KNITWEAR FOR BABY, BOYS, GIRLS AND MATERNITY.</p>
      </section>

      <section className="section">
        <div style={{textAlign:'center', marginBottom:30}}>
          <h2>FIND THEIR FAVOURITE KNITS! 🧶</h2>
          <p className="muted">KNITWEAR ONLY. MADE FOR LITTLE LEAPS.</p>
        </div>

        <form action="/shop" method="GET" style={{
          maxWidth:480,
          margin:'0 auto 30px',
          display:'flex',
          gap:10
        }}>
          {category !== 'All' && <input type="hidden" name="category" value={category} />}
          <input
            type="search"
            name="search"
            placeholder="🔍 SEARCH KNITWEAR..."
            defaultValue={search}
            style={{
              flex:1,
              minWidth:0,
              padding:14,
              borderRadius:25,
              border:'2px solid #dff3ff'
            }}
          />
          <button className="kids-button" type="submit">Search</button>
        </form>

        <div style={{marginBottom:28}}>
          <h3 style={{textAlign:'center'}}>SHOP BY DEPARTMENT</h3>
          <div style={{
            display:'flex',
            justifyContent:'center',
            gap:12,
            flexWrap:'wrap',
            marginTop:15
          }}>
            {departments.map((item) => (
              <Link key={item} href={filterLink(item)} style={{
                background: category === item ? '#ffca35' : '#dff3ff',
                padding:'12px 22px',
                borderRadius:30,
                fontWeight:900
              }}>
                {item === 'All' ? '🌈 All' : item}
              </Link>
            ))}
          </div>
        </div>

        <div style={{marginBottom:35}}>
          <h3 style={{textAlign:'center'}}>SHOP BY KNIT STYLE</h3>
          <div style={{
            display:'flex',
            justifyContent:'center',
            gap:10,
            flexWrap:'wrap',
            marginTop:15
          }}>
            {knitStyles.map((item) => (
              <Link key={item} href={filterLink(item)} style={{
                background: category === item ? '#ffca35' : '#fff0e9',
                padding:'10px 16px',
                borderRadius:25,
                fontWeight:800,
                fontSize:13
              }}>
                {item}
              </Link>
            ))}
          </div>
        </div>

        <div style={{
          display:'flex',
          justifyContent:'space-between',
          alignItems:'center',
          gap:12,
          flexWrap:'wrap',
          marginBottom:20
        }}>
          <h2 style={{fontSize:24, margin:0}}>
            {category === 'All' ? 'ALL KNITWEAR' : category.toUpperCase()}
          </h2>
          <span className="muted">{filteredProducts.length} PRODUCT(S) {style ? '· '+style.toUpperCase() : ''} {saleOnly ? '· SALE' : ''}</span>
        </div>

        <div className="kids-product-grid">
          {filteredProducts.length > 0 ? (
            filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))
          ) : (
            <div style={{
              gridColumn:'1/-1',
              textAlign:'center',
              padding:50,
              background:'#fff0e9',
              borderRadius:25
            }}>
              <div style={{fontSize:65}}>🐰</div>
              <h2>NO KNITWEAR FOUND!</h2>
              <p>TRY ANOTHER KNITWEAR CATEGORY OR SEARCH.</p>
              <Link href="/shop" className="kids-button">View All Products</Link>
            </div>
          )}
        </div>
      </section>

      <footer className="kids-footer">
        <div className="footer-logo">
          <img src="/brand/looper-leap-neon-wordmark.webp" alt="LOOPER LEAP" className="brand-wordmark-image" />
        </div>
        <p>Little Style. Big Smile.</p>
        <div className="footer-links">
          <Link href="/">Home</Link>
          <Link href="/shop">Shop</Link>
          <Link href="/cart">Cart</Link>
        </div>
        <small>© {new Date().getFullYear()}. All Rights Reserved.</small>
      </footer>
    </main>
  );
}
