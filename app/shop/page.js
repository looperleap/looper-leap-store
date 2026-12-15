import Link from 'next/link';
import { getProducts } from '@/lib/data';
import ProductCard from '@/components/ProductCard';

export const dynamic = 'force-dynamic';

export default async function Shop({ searchParams }) {
  const products = await getProducts();

  const category = searchParams?.category || 'All';
  const search = searchParams?.search || '';

  const categories = ['All', 'Baby', 'Girls', 'Boys', 'Maternity'];

  const filteredProducts = products.filter((product) => {
    const matchesCategory =
      category === 'All' || product.category === category;

    const matchesSearch =
      product.name.toLowerCase().includes(search.toLowerCase());

    return matchesCategory && matchesSearch;
  });

  return (
    <main className="kids-store">

      <div className="kids-announcement">
        🧶 LOOPER LEAP — LITTLE KNITS. BIG SMILES! 💛
      </div>

      <header className="kids-header">
        <Link href="/" className="kids-logo">
          🐰 <span className="logo-blue">LOOPER</span>{' '}
          <span className="logo-yellow">LEAP</span>
        </Link>

        <nav className="kids-nav">
          <Link href="/">Home</Link>
          <Link href="/shop">Shop</Link>
          <Link href="/cart">Cart 🛍️</Link>
        </nav>

        <div className="kids-actions">
          <Link href="/account">👤 Account</Link>
        </div>
      </header>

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

        <p>
          SOFT, COLOURFUL KNITWEAR FOR BABY, BOYS, GIRLS AND MATERNITY.
        </p>
      </section>

      <section className="section">

        <div style={{textAlign:'center', marginBottom:30}}>
          <h2>FIND THEIR FAVOURITE KNITS! 🧶</h2>
          <p className="muted">KNITWEAR ONLY. MADE FOR LITTLE LEAPS.</p>
        </div>

        <form
          action="/shop"
          method="GET"
          style={{
            maxWidth:450,
            margin:'0 auto 30px',
            display:'flex',
            gap:10
          }}
        >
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

          <button className="kids-button" type="submit">
            Search
          </button>
        </form>

        <div style={{
          display:'flex',
          justifyContent:'center',
          gap:12,
          flexWrap:'wrap',
          marginBottom:35
        }}>
          {categories.map((item) => (
            <Link
              key={item}
              href={item === 'All' ? '/shop' : `/shop?category=${item}`}
              style={{
                background: category === item ? '#ffca35' : '#dff3ff',
                padding:'12px 22px',
                borderRadius:30,
                fontWeight:900
              }}
            >
              {item === 'All' ? '🌈 All' : item}
            </Link>
          ))}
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
              <Link href="/shop" className="kids-button">
                View All Products
              </Link>
            </div>
          )}
        </div>

      </section>

      <footer className="kids-footer">
        <div className="footer-logo">
          🐰 <span>LOOPER</span>{' '}
          <strong>LEAP</strong>
        </div>

        <p>Little Style. Big Smile.</p>

        <div className="footer-links">
          <Link href="/">Home</Link>
          <Link href="/shop">Shop</Link>
          <Link href="/cart">Cart</Link>
        </div>

        <small>© 2026 LOOPER LEAP. All Rights Reserved.</small>
      </footer>

    </main>
  );
}    const isDepartment = ['All', 'Baby', 'Girls', 'Boys', 'Maternity', 'Kids'].includes(category);
    const matchesDepartment =
      category === 'All' ||
      (isDepartment && (product.category === category ||
        (category === 'Girls' && product.category === 'Kids') ||
        (category === 'Boys' && product.category === 'Kids')));
    const styleTerm = category.toLowerCase().replace(/^knit\\s+/, '').replace(/s$/, '');
    const matchesKnitStyle =
      isDepartment ||
      [product.name, product.description, product.material, product.fabric, product.product_type]
        .filter(Boolean).join(' ').toLowerCase().includes(styleTerm);
    const matchesCategory = matchesDepartment && matchesKnitStyle;

    const matchesSearch =
      product.name.toLowerCase().includes(search.toLowerCase());

    return matchesCategory && matchesSearch;
  });

  return (
    <main className="kids-store">

      <div className="kids-announcement">
        🧶 LOOPER LEAP — LITTLE KNITS. BIG SMILES! 💛
      </div>

      <header className="kids-header">
        <Link href="/" className="kids-logo">
          🐰 <span className="logo-blue">LOOPER</span>{' '}
          <span className="logo-yellow">LEAP</span>
        </Link>

        <nav className="kids-nav">
          <Link href="/">Home</Link>
          <Link href="/shop">Shop</Link>
          <Link href="/cart">Cart 🛍️</Link>
        </nav>

        <div className="kids-actions">
          <Link href="/account">👤 Account</Link>
        </div>
      </header>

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

        <p>
          SOFT, COLOURFUL KNITWEAR FOR BABY, BOYS, GIRLS AND MATERNITY.
        </p>
      </section>

      <section className="section">

        <div style={{textAlign:'center', marginBottom:30}}>
          <h2>FIND THEIR FAVOURITE KNITS! 🧶</h2>
          <p className="muted">KNITWEAR ONLY. MADE FOR LITTLE LEAPS.</p>
        </div>

        <form
          action="/shop"
          method="GET"
          style={{
            maxWidth:450,
            margin:'0 auto 30px',
            display:'flex',
            gap:10
          }}
        >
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

          <button className="kids-button" type="submit">
            Search
          </button>
        </form>

        <div style={{
          display:'flex',
          justifyContent:'center',
          gap:12,
          flexWrap:'wrap',
          marginBottom:35
        }}>
          {categories.map((item) => (
            <Link
              key={item}
              href={item === 'All' ? '/shop' : `/shop?category=${item}`}
              style={{
                background: category === item ? '#ffca35' : '#dff3ff',
                padding:'12px 22px',
                borderRadius:30,
                fontWeight:900
              }}
            >
              {item === 'All' ? '🌈 All' : item}
            </Link>
          ))}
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
              <Link href="/shop" className="kids-button">
                View All Products
              </Link>
            </div>
          )}
        </div>

      </section>

      <footer className="kids-footer">
        <div className="footer-logo">
          🐰 <span>LOOPER</span>{' '}
          <strong>LEAP</strong>
        </div>

        <p>Little Style. Big Smile.</p>

        <div className="footer-links">
          <Link href="/">Home</Link>
          <Link href="/shop">Shop</Link>
          <Link href="/cart">Cart</Link>
        </div>

        <small>© 2026 LOOPER LEAP. All Rights Reserved.</small>
      </footer>

    </main>
  );
}
