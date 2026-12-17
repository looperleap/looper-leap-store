import { formatINR } from '@/lib/india-only.mjs';

export default function IndiaPrice({ product, className = '' }) {
  const price = Number(product.sale_price || product.mrp || 0);
  const mrp = Number(product.mrp || price);

  return (
    <span className={className}>
      {formatINR(price)}
      {mrp > price ? <del className="ll-india-price-mrp"> {formatINR(mrp)}</del> : null}
    </span>
  );
}
