import Link from 'next/link';

export default function ProductCard({ product }) {
  const price = Number(product.sale_price || product.mrp || 0);
  const mrp = Number(product.mrp || price);
  const discount = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
  const image = product.image_urls?.[0] || product.image_url;

  return (
    <Link className="ll-product-card" href={'/product/' + product.slug}>
      <div className="ll-product-card-image">
        {image ? <img src={image} alt={product.name} loading="lazy" /> : <div className="ll-product-placeholder">LOOPER LEAP</div>}
        {discount > 0 && <span className="ll-product-discount">{discount}% OFF</span>}
        <span className="ll-product-quick-view">VIEW PRODUCT ↗</span>
      </div>
      <div className="ll-product-card-info">
        <span className="ll-product-category">{product.category || 'LOOPER LEAP'}</span>
        <h3>{product.name}</h3>
        <div className="ll-product-prices"><strong>₹{price.toLocaleString('en-IN')}</strong>{mrp > price && <del>₹{mrp.toLocaleString('en-IN')}</del>}</div>
      </div>
    </Link>
  );
}
