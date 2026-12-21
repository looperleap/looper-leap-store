import Link from 'next/link';
import { getCatalogPage } from '@/lib/data';
import ProductCard from '@/components/ProductCard';
import StoreHeader from '@/components/StoreHeader';
import BrandWordmark from '@/components/BrandWordmark';
import ProductListTracker from '@/components/ProductListTracker';

export const dynamic = 'force-dynamic';

const departments = ['All', 'Baby', 'Kids', 'Girls', 'Boys', 'Maternity'];
const knitStyles = [
  'Knit Tops', 'Knit T-Shirts', 'Knit Dresses', 'Knit Rompers', 'Knit Cardigans',
  'Knit Sweaters', 'Knit Pants', 'Knit Shorts', 'Knit Nightwear', 'Knit Co-ord Sets'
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
  'Knit Co-ord Sets': ['co-ord', 'coord', 'co ord', 'set', 'combo']
};

function safeParam(value, max = 80) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

const categorySeo = {
  Baby: {
    title: 'Baby Wear & Infant Clothing in India',
    description: 'Shop soft everyday baby wear and infant clothing from LOOPER LEAP. Explore comfortable cotton styles for little ones across India.',
  },
  Kids: {
    title: 'Kids Clothing Collection in India',
    description: 'Explore thoughtfully made kids clothing from LOOPER LEAP, with everyday comfort, playful styles and delivery across India.',
  },
  Boys: {
    title: 'Boys Wear & Clothing in India',
    description: 'Discover comfortable boys wear from LOOPER LEAP, including everyday tops, T-shirts, bottoms and coordinated clothing sets.',
  },
  Girls: {
    title: 'Girls Wear & Clothing in India',
    description: 'Explore girls clothing from LOOPER LEAP, with comfortable everyday styles, playful designs and cotton collections.',
  },
  Maternity: {
    title: 'Maternity Clothing Collection in India',
    description: 'Discover comfortable maternity clothing from LOOPER LEAP, thoughtfully selected for everyday wear across India.',
  },
};

export function generateMetadata({ searchParams }) {
  const requestedCategory = safeParam(searchParams?.category, 32);
  const category = departments.includes(requestedCategory) ? requestedCategory : 'All';
  const hasNonCategoryFilters = Boolean(
    searchParams?.search || searchParams?.style || searchParams?.collection ||
    searchParams?.sale || (searchParams?.sort && searchParams.sort !== 'newest') ||
    (searchParams?.page && String(searchParams.page) !== '1')
  );
  const canonical = category === 'All'
    ? '/shop'
    : '/shop?category=' + encodeURIComponent(category);
  const seo = categorySeo[category];
  const title = seo?.title || 'Shop the LOOPER LEAP India Collection';
  const description = seo?.description || 'Explore LOOPER LEAP baby and kids clothing collections. Shop the India store in INR with delivery across India.';

  return {
    title,
    description,
    alternates: { canonical },
    robots: hasNonCategoryFilters
      ? { index: false, follow: true }
      : { index: true, follow: true },
    openGraph: {
      type: 'website',
      locale: 'en_IN',
      url: canonical,
      title: title + ' | LOOPER LEAP',
      description,
    },
  };
}

function buildPageUrl(values, page) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value && value !== 'All') params.set(key, value);
  }
  if (page > 1) params.set('page', String(page));
  const query = params.toString();
  return query ? `/shop?${query}` : '/shop';
}

export default async function Shop({ searchParams }) {
  const category = safeParam(searchParams?.category, 32) || 'All';
  const search = safeParam(searchParams?.search);
  const style = safeParam(searchParams?.style, 40);
  const sort = ['price-low-high', 'price-high-low'].includes(searchParams?.sort) ? searchParams.sort : 'newest';
  const collection = searchParams?.collection === 'trending' ? 'trending' : '';
  const saleOnly = searchParams?.sale === 'true';
  const pageValue = safeParam(String(searchParams?.page || '1'), 8);
  const page = /^\d+$/.test(pageValue) ? Math.max(1, Math.min(Number(pageValue), 4167)) : 1;
  const selectedCategory = departments.includes(category) ? category : 'All';
  const terms = styleTerms[style] || [];
  const { products, hasMore, page: currentPage } = await getCatalogPage({
    category: selectedCategory,
    search,
    styleTerms: terms,
    sort,
    featured: collection === 'trending',
    saleOnly,
    page,
    pageSize: 24
  });

  const filterValues = {
    category: selectedCategory === 'All' ? '' : selectedCategory,
    search,
    style,
    sort: sort === 'newest' ? '' : sort,
    collection,
    sale: saleOnly ? 'true' : ''
  };
  const filterLink = (item) => buildPageUrl({ ...filterValues, category: item === 'All' ? '' : item }, 1);
  const title = selectedCategory === 'All' ? 'The Collection' : selectedCategory + ' Collection';
  const activeFilters = [style, collection === 'trending' ? 'Featured' : '', saleOnly ? 'Offers' : ''].filter(Boolean);

  return (
    <main className="ll-storefront ll-collection-page">
      <StoreHeader />
      <ProductListTracker products={products} category={selectedCategory} />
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
            {selectedCategory !== 'All' && <input type="hidden" name="category" value={selectedCategory} />}
            {style && <input type="hidden" name="style" value={style} />}
            {collection && <input type="hidden" name="collection" value={collection} />}
            {saleOnly && <input type="hidden" name="sale" value="true" />}
            <input type="search" name="search" placeholder="Search the collection" defaultValue={search} aria-label="Search products" maxLength={80} />
            <button type="submit" aria-label="Search">SEARCH ↗</button>
          </form>
          <form action="/shop" method="GET" className="ll-sort-control">
            {selectedCategory !== 'All' && <input type="hidden" name="category" value={selectedCategory} />}
            {search && <input type="hidden" name="search" value={search} />}
            {style && <input type="hidden" name="style" value={style} />}
            {collection && <input type="hidden" name="collection" value={collection} />}
            {saleOnly && <input type="hidden" name="sale" value="true" />}
            <span>SORT BY</span>
            <select name="sort" defaultValue={sort} aria-label="Sort products">
              <option value="newest">Newest</option>
              <option value="price-low-high">Price: Low to High</option>
              <option value="price-high-low">Price: High to Low</option>
            </select>
            <button type="submit" aria-label="Apply sorting">SORT</button>
          </form>
        </div>

        <div className="ll-department-tabs" aria-label="Shop by department">
          <Link href={buildPageUrl({ ...filterValues, sale: saleOnly ? '' : 'true' }, 1)} className={saleOnly ? 'is-active' : ''}>OFFERS</Link>
          {departments.map((item) => (
            <Link key={item} href={filterLink(item)} className={selectedCategory === item ? 'is-active' : ''}>
              {item === 'All' ? 'ALL' : item.toUpperCase()}
            </Link>
          ))}
        </div>

        <div className="ll-collection-heading">
          <div>
            <p className="ll-eyebrow">CURATED FOR EVERYDAY</p>
            <h2>{selectedCategory === 'All' ? 'Shop All' : selectedCategory}</h2>
            {activeFilters.length > 0 && <p className="ll-active-filters">{activeFilters.join(' · ')}</p>}
          </div>
          <span>SHOWING {products.length} {products.length === 1 ? 'PRODUCT' : 'PRODUCTS'} · PAGE {currentPage}</span>
        </div>

        <div className="ll-style-filters">
          {knitStyles.map((item) => (
            <Link key={item} href={buildPageUrl({ ...filterValues, style: item }, 1)} className={style === item ? 'is-active' : ''}>
              {item.replace(/^Knit /, '')}
            </Link>
          ))}
        </div>

        {products.length > 0 ? (
          <>
            <div className="ll-product-grid">
              {products.map((product) => <ProductCard key={product.id} product={product} />)}
            </div>
            <nav className="ll-catalog-pagination" aria-label="Product pages">
              {currentPage > 1 && <Link href={buildPageUrl(filterValues, currentPage - 1)} rel="prev">PREVIOUS</Link>}
              <span>PAGE {currentPage}</span>
              {hasMore && <Link href={buildPageUrl(filterValues, currentPage + 1)} rel="next">NEXT</Link>}
            </nav>
          </>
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
