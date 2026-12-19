import Link from 'next/link';
import IndiaPrice from '@/components/IndiaPrice';
import WishlistButton from '@/components/WishlistButton';

export default function ProductCard({ product }) {
  const image = product.image_urls?.[0] || product.image_url;

  return (
    <article className="ll-product-card" style={{ position: 'relative' }}>
      <WishlistButton product={product} compact />
      <Link href={'/product/' + product.slug}>
      <div className="ll-product-card-image">
        {image ? <img src={image} alt={product.name} loading="lazy" /> : <div className="ll-product-placeholder">LOOPER LEAP</div>}
        <span className="ll-product-quick-view">VIEW PRODUCT ↗</span>
      </div>
      <div className="ll-product-card-info">
        <span className="ll-product-category">{product.category || 'LOOPER LEAP'}</span>
        <h3>{product.name}</h3>
        <div className="ll-product-prices"><strong><IndiaPrice product={product} /></strong></div>
      </div>
      </Link>
    </article>
  );
}
