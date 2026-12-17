export default function CountryPrice({ product, className = '' }) {
  const price = Number(product.sale_price || product.mrp || 0);
  const mrp = Number(product.mrp || price);
  const formatted = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(price);
  const original = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(mrp);

  return (
    <span className={className}>
      ₹{formatted}
      {mrp > price ? <del className="ll-country-price-mrp"> ₹{original}</del> : null}
    </span>
  );
}
