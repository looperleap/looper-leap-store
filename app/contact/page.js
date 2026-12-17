import Link from 'next/link';
import StoreHeader from '@/components/StoreHeader';

export const metadata = {
  title: 'Contact Us | LOOPER LEAP',
  description: 'Get in touch with the LOOPER LEAP customer support team.'
};

export default function ContactPage() {
  return (
    <main className="ll-storefront ll-contact-page">
      <StoreHeader />
      <section className="ll-contact-content" style={{ maxWidth: 760, margin: '0 auto', padding: '72px 24px 96px' }}>
        <p className="ll-eyebrow">WE ARE HERE TO HELP</p>
        <h1 style={{ fontSize: 'clamp(2.2rem, 6vw, 4rem)', lineHeight: 1.05, margin: '12px 0 20px' }}>
          Get in touch.
        </h1>
        <p style={{ maxWidth: 560, lineHeight: 1.8, marginBottom: 32 }}>
          Have a question about an order, our collections or LOOPER LEAP? Send our team an email and we’ll be happy to help.
        </p>
        <div style={{ border: '1px solid #dedbd5', padding: 24, borderRadius: 4 }}>
          <p className="ll-eyebrow">CUSTOMER SUPPORT</p>
          <a href="mailto:looperleap@gmail.com" style={{ display: 'inline-block', fontSize: 'clamp(1.1rem, 3vw, 1.5rem)', fontWeight: 600, marginTop: 8 }}>
            looperleap@gmail.com
          </a>
          <p style={{ lineHeight: 1.7, marginTop: 16 }}>
            For support, please include your order number (if applicable) and a brief description of your query.
          </p>
        </div>
        <p style={{ marginTop: 32 }}>
          <Link href="/shop">Continue shopping ↗</Link>
        </p>
      </section>
    </main>
  );
}
