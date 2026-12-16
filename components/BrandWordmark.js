export default function BrandWordmark({ className = '' }) {
  return (
    <span className={`brand-wordmark ${className}`.trim()} aria-label="LOOPER LEAP">
      <span className="brand-wordmark-main">
        <span className="brand-wordmark-looper">LOOPER</span>
        <span className="brand-wordmark-leap">LEAP</span>
      </span>
      <sup>TM</sup>
    </span>
  );
}
