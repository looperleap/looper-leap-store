import Link from 'next/link';
import StoreHeader from '@/components/StoreHeader';

export const metadata = {
  title: 'Order Tracking | LOOPER LEAP',
  description: 'LOOPER LEAP order tracking will be available after courier integration.'
};

export default function TrackOrderPage() {
  return (
    <main className="ll-storefront ll-policy-page">
      <StoreHeader />
      <section style={{ maxWidth: 760, margin: '0 auto', padding: '72px 24px 96px', textAlign: 'center' }}>
        <p className="ll-eyebrow">CUSTOMER CARE</p>
        <h1 style={{ fontSize: 'clamp(2rem, 6vw, 3.5rem)' }}>Order tracking is coming soon.</h1>
        <p style={{ lineHeight: 1.8, color: '#737d75' }}>
          We are preparing courier and transport integration. Until tracking is enabled, please contact our team with your order number for an update.
        </p>
        <p><a href="mailto:looperleap@gmail.com" style={{ color: '#087fa0', fontWeight: 800 }}>looperleap@gmail.com</a></p>
        <Link href="/account/orders">View my orders ↗</Link>
      </section>
    </main>
  );
}
