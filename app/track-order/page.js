import Link from 'next/link';
import StoreHeader from '@/components/StoreHeader';

export const metadata = {
  title: 'Order Tracking | LOOPER LEAP',
  description: 'View LOOPER LEAP order progress and courier tracking references in your account.'
};

export default function TrackOrderPage() {
  return (
    <main className="ll-storefront ll-policy-page">
      <StoreHeader />
      <section style={{ maxWidth: 760, margin: '0 auto', padding: '72px 24px 96px', textAlign: 'center' }}>
        <p className="ll-eyebrow">CUSTOMER CARE</p>
        <h1 style={{ fontSize: 'clamp(2rem, 6vw, 3.5rem)' }}>Track your LOOPER LEAP order.</h1>
        <p style={{ lineHeight: 1.8, color: '#737d75' }}>
          Sign in to your account to view your order status and any courier tracking number added by our team. Live courier location updates and automatic carrier integration are not available yet.
        </p>
        <p><a href="mailto:looperleap@gmail.com" style={{ color: '#087fa0', fontWeight: 800 }}>looperleap@gmail.com</a></p>
        <Link href="/account/orders" style={{ display: 'inline-block', marginTop: 12, padding: '13px 20px', background: '#087fa0', color: '#fff', fontWeight: 800, textDecoration: 'none' }}>View my orders and tracking ↗</Link>
      </section>
    </main>
  );
}
