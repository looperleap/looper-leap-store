import Link from 'next/link';
import { getProducts } from '@/lib/data';
import ProductCard from '@/components/ProductCard';
import StoreHeader from '@/components/StoreHeader';
import BrandWordmark from '@/components/BrandWordmark';

export const dynamic = 'force-dynamic';

const departments = ['All', 'Baby', 'Girls', 'Boys', 'Nightwear', 'Maternity'];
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
  'Pyjama Sets': ['pyjama', 'pajama', 'night suit', 'sleepwear'],
  'Night Suits': ['night suit', 'nightwear', 'sleepwear', 'pyjama', 'pajama'],
  'Sleepwear': ['sleepwear', 'nightwear', 'night suit', 'pyjama', 'pajama'],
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

  const categoryLink = (item) => {
    const params = new URLSearchParams();
    if (item !== 'All') params.set('category', item);
    if (search) params.set('search', search);
    if (sort !== 'newest') params.set('sort', sort);
    if (collection) params.set('collection', collection);
    if (saleOnly) params.set('sale', 'true');
    const query = params.toString();
    return query ? `/shop?${query}` : '/shop';
  };

  const styleLink = (item) => {
    const params = new URLSearchParams();
    if (category !== 'All') params.set('category', category);
    if (search) params.set('search', search);
    if (item) params.set('style', item);
    if (sort !== 'newest') params.set('sort', sort);
    if (collection) params.set('collection', collection);
    if (saleOnly) params.set('sale', 'true');
    const query = params.toString();
    return query ? `/shop?${query}` : '/shop';
  };

  const title = category === 'All' ? 'The Collection' : category + ' Collection';
  const activeFilters = [style, saleOnly ? 'Sale' : '', collection === 'trending' ? 'Featured' : ''].filter(Boolean);

  return (
    <main className="ll-storefront ll-collection-page">
      <StoreHeader />
      <section className="ll-collection-hero">
        <div className="ll-collection-hero-inner">
          <p className="ll-eyebrow">THE LOOPER LEAP COLLECTION</p>
          <h1>{title}</h1>
          <p>Everyday comfort, thoughtfully made.</p>
          <span className="ll-collection-rule" />
        </div>
      </section>

      <section className="ll-collection-content">
        <div className="ll-collection-toolbar">
          <form action="/shop" method="GET" className="ll-search-form">
            {category !== 'All' && <input type="hidden" name="category" value={category} />}
            {style && <input type="hidden" name="style" value={style} />}
            {sort !== 'newest' && <input type="hidden" name="sort" value={sort} />}
            {collection && <input type="hidden" name="collection" value={collection} />}
            {saleOnly && <input type="hidden" name="sale" value="true" />}
            <input type="search" name="search" placeholder="Search the collection" defaultValue={search} aria-label="Search products" />
            <button type="submit" aria-label="Search">SEARCH ↗</button>
          </form>
          <form action="/shop" method="GET" className="ll-sort-control">
            {category !== 'All' && <input type="hidden" name="category" value={category} />}
            {style && <input type="hidden" name="style" value={style} />}
            {search && <input type="hidden" name="search" value={search} />}
            {collection && <input type="hidden" name="collection" value={collection} />}
            {saleOnly && <input type="hidden" name="sale" value="true" />}
            <label htmlFor="shop-sort">SORT BY</label>
            <select id="shop-sort" name="sort" defaultValue={sort}>
              <option value="newest">Newest</option>
              <option value="price-low-high">Price: Low to High</option>
              <option value="price-high-low">Price: High to Low</option>
            </select>
            <button type="submit" className="ll-sort-submit">APPLY</button>
          </form>
        </div>

        <div className="ll-department-tabs" aria-label="Shop by department">
          {departments.map((item) => (
            <Link key={item} href={categoryLink(item)} className={category === item ? 'is-active' : ''}>
              {item === 'All' ? 'ALL' : item.toUpperCase()}
            </Link>
          ))}
        </div>

        <div className="ll-collection-heading">
          <div>
            <p className="ll-eyebrow">CURATED FOR EVERYDAY</p>
            <h2>{category === 'All' ? 'Shop All' : category}</h2>
            {activeFilters.length > 0 && <p className="ll-active-filters">{activeFilters.join(' · ')}</p>}
          </div>
          <span>{filteredProducts.length} {filteredProducts.length === 1 ? 'PRODUCT' : 'PRODUCTS'}</span>
        </div>

        <div className="ll-style-filters">
          {knitStyles.map((item) => (
            <Link key={item} href={styleLink(item)} className={style === item ? 'is-active' : ''}>
              {item.replace(/^Knit /, '')}
            </Link>
          ))}
        </div>

        {filteredProducts.length > 0 ? (
          <div className="ll-product-grid">
            {filteredProducts.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        ) : (
          <div className="ll-empty-state">
            <p className="ll-eyebrow">NO MATCHING PRODUCTS</p>
            <h2>Nothing here just yet.</h2>
            <p>Try another category or clear your search to explore the full collection.</p>
            <Link href="/shop" className="ll-matte-button">VIEW ALL PRODUCTS ↗</Link>
          </div>
        )}
      </section>

      <footer className="ll-store-footer">
        <Link href="/" className="ll-store-footer-logo"><BrandWordmark /></Link>
        <p>THE LEADER OF ELITE.</p>
        <div><Link href="/shop">SHOP</Link><Link href="/account">ACCOUNT</Link><Link href="/cart">SHOPPING BAG</Link><Link href="/policies/returns">POLICIES</Link></div>
        <small>© {new Date().getFullYear()} LOOPER LEAP. ALL RIGHTS RESERVED.</small>
      </footer>
    </main>
  );
}
