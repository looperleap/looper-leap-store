export default function BrandWordmark({ className = '' }) {
  return (
    <span className={`brand-wordmark ${className}`.trim()} role="img" aria-label="LOOPER LEAP">
      <span className="brand-wordmark-main">L<span className="brand-wordmark-double-o">OO</span>PER&nbsp;LEAP</span>
      <sup>TM</sup>
    </span>
  );
}
