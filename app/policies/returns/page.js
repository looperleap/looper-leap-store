import Link from 'next/link';
import StoreHeader from '@/components/StoreHeader';

export const metadata = {
  title: 'Returns & Refunds | LOOPER LEAP',
  description: 'How to contact LOOPER LEAP about a return, exchange or refund request.'
};

export default function ReturnsPage() {
  return (
    <main className="ll-storefront ll-policy-page">
      <StoreHeader />
      <section style={{ maxWidth: 860, margin: '0 auto', padding: '64px 22px 88px' }}>
        <p className="ll-eyebrow">CUSTOMER CARE</p>
        <h1 style={{ fontSize: 'clamp(2.2rem, 6vw, 4rem)', lineHeight: 1.05, margin: '12px 0 20px' }}>
          Returns &amp; Refunds
        </h1>
        <p style={{ maxWidth: 680, lineHeight: 1.8 }}>
          Need help with an order? Contact our customer support team before sending an item back.
          We will review your order and confirm the next steps, including whether the item is eligible
          for a return, exchange or refund.
        </p>
        <div style={{ marginTop: 32, padding: 24, border: '1px solid #dedbd5', borderRadius: 4 }}>
          <h2 style={{ fontSize: 20, margin: '0 0 12px' }}>How to request help</h2>
          <ol style={{ paddingLeft: 22, lineHeight: 1.9 }}>
            <li>Email us with your order number and the item you need help with.</li>
            <li>Briefly explain the reason for your request and include clear photos if the item is damaged or incorrect.</li>
            <li>Wait for our team to confirm eligibility and provide return instructions. Please do not dispatch an item before receiving those instructions.</li>
            <li>Any approved return will be checked after it reaches us. Refund or exchange processing will be confirmed by our support team.</li>
          </ol>
        </div>
        <div style={{ marginTop: 24 }}>
          <h2 style={{ fontSize: 20 }}>Contact customer support</h2>
          <p style={{ lineHeight: 1.8 }}>
            Email <a href="mailto:looperleap@gmail.com" style={{ textDecoration: 'underline' }}>looperleap@gmail.com</a>
            {' '}and include your order number.
          </p>
          <p style={{ fontSize: 13, lineHeight: 1.7, color: '#777' }}>
            Return eligibility, timelines and any applicable charges must be confirmed for your order
            by our support team. This page does not promise an automatic return or refund.
          </p>
        </div>
        <p style={{ marginTop: 32, display: 'flex', gap: 20, flexWrap: 'wrap' }}>
          <Link href="/contact">Contact us ↗</Link>
          <Link href="/shop">Continue shopping ↗</Link>
        </p>
      </section>
    </main>
  );
}
