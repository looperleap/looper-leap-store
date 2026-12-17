import Link from 'next/link';
import { notFound } from 'next/navigation';
import StoreHeader from '@/components/StoreHeader';
import BrandWordmark from '@/components/BrandWordmark';

const policies = {
  terms: {
    title: 'Terms & Conditions',
    intro: 'These terms apply to orders placed through the LOOPER LEAP India storefront.',
    sections: [
      ['India-only service', 'This storefront accepts orders for delivery addresses within India. Prices are displayed in Indian Rupees (INR). International destinations and foreign-currency checkout are not supported in this phase.'],
      ['Products and pricing', 'Product descriptions, images, sizes and availability are provided to help you make a purchase. Colours may look different across screens. The price and product details shown at checkout are the basis of your order. An order is subject to stock availability and confirmation.'],
      ['Payment', 'Cash on Delivery is the currently enabled payment method. Online payment must not be treated as available until it is explicitly enabled and confirmed on the checkout page.'],
      ['Orders and cancellations', 'Order status and cancellation eligibility are governed by the order workflow shown in your account. Orders already dispatched cannot be cancelled through the self-service cancellation flow.'],
      ['Returns and refunds', 'Please read the Returns Policy before requesting a return. COD refunds, when approved, are handled manually; submitting a request does not itself authorise a refund.'],
      ['Contact and changes', 'These terms must be reviewed with the seller’s legal identity and customer-support contact details before public launch. LOOPER LEAP may update product information and these terms as the service evolves.'],
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    intro: 'This policy explains how information is used when you browse or place an order on the LOOPER LEAP India storefront.',
    sections: [
      ['Information collected', 'Account and order information may include your name, email address, Indian mobile number, delivery address, PIN code, order items, order status and payment-method reference. Authentication and essential session data are also processed.'],
      ['How information is used', 'Information is used to create and secure your account, accept and fulfil orders, provide order support and tracking, process return requests, prevent fraud and meet applicable legal obligations. Marketing messages are sent only where you have provided the required consent.'],
      ['Service providers', 'Information may be processed by the hosting, database, authentication, payment and delivery providers required to operate the service. Payment credentials should be handled by the payment provider and must not be stored in the storefront.'],
      ['Retention and security', 'Order and invoice records may need to be retained for business and legal purposes. Access controls and server-side permissions are used to protect account and administrative data. No online service can guarantee absolute security.'],
      ['Your choices', 'You may manage account and newsletter preferences through the available account features. A verified contact channel and the seller’s legal details must be published before launch for privacy requests and complaints.'],
    ],
  },
  shipping: {
    title: 'Shipping Policy',
    intro: 'LOOPER LEAP’s current storefront is limited to domestic deliveries within India.',
    sections: [
      ['Delivery area', 'Only Indian delivery addresses with a valid six-digit PIN code are accepted by checkout. International shipping to the UAE, Saudi Arabia or other countries is not offered by this storefront.'],
      ['Delivery charges and estimates', 'The current application does not yet calculate a live courier rate or provide a carrier-backed delivery estimate. Any shipping charge and delivery estimate must be clearly communicated to the customer before the order is accepted.'],
      ['Order processing and tracking', 'After an order is confirmed and packed, the admin team may record an Indian carrier tracking or AWB reference. Live courier booking and automatic carrier tracking are not currently connected.'],
      ['Delivery issues', 'If an order is delayed, marked delivered incorrectly or arrives damaged, retain the order reference and use the available account return/support workflow. A verified customer-support contact must be published before public launch.'],
    ],
  },
  returns: {
    title: 'Returns & Refunds Policy',
    intro: 'Return requests are reviewed against the order record and the product condition.',
    sections: [
      ['Request eligibility', 'The current self-service return endpoint accepts requests only for orders marked Delivered and linked to the signed-in customer account. The order ID and a reason are required.'],
      ['Review process', 'Submitting a request does not mean it has been approved. The LOOPER LEAP admin team reviews the request and updates its status. The current application does not define a customer-facing return window or a full pickup/reverse-logistics integration; these business rules must be confirmed and published before public launch.'],
      ['Refunds', 'For Cash on Delivery orders, an approved refund is settled manually outside the website. The current application records the refund decision/status but does not initiate a bank transfer or payment-gateway refund automatically.'],
      ['Items and evidence', 'Please keep the product, tags and packaging available while a return request is reviewed. The business must confirm final product-condition, exchange, non-returnable-item and refund-timing rules before this policy is made live.'],
    ],
  },
};

export function generateStaticParams() {
  return Object.keys(policies).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }) {
  const policy = policies[params.slug];
  return policy ? { title: policy.title, description: policy.intro } : {};
}

export default function PolicyPage({ params }) {
  const policy = policies[params.slug];
  if (!policy) notFound();
  return (
    <main className="ll-storefront">
      <StoreHeader />
      <article style={{ maxWidth: 900, margin: '0 auto', padding: '48px 22px 72px' }}>
        <p className="ll-eyebrow">LOOPER LEAP · INDIA ONLY</p>
        <h1 style={{ fontSize: 'clamp(32px, 5vw, 48px)' }}>{policy.title}</h1>
        <p style={{ color: '#667085', lineHeight: 1.8, maxWidth: 720 }}>{policy.intro}</p>
        {policy.sections.map(([heading, body]) => (
          <section key={heading} style={{ marginTop: 28 }}>
            <h2 style={{ fontSize: 21 }}>{heading}</h2>
            <p style={{ color: '#475467', lineHeight: 1.9 }}>{body}</p>
          </section>
        ))}
        <p style={{ marginTop: 36 }}><Link href="/shop">Continue shopping ↗</Link></p>
      </article>
      <footer className="ll-store-footer"><Link href="/" className="ll-store-footer-logo"><BrandWordmark /></Link><p>THE LEADER OF ELITE.</p><div><Link href="/policies/terms">TERMS</Link><Link href="/policies/privacy">PRIVACY</Link><Link href="/policies/shipping">SHIPPING</Link><Link href="/policies/returns">RETURNS</Link></div></footer>
    </main>
  );
}
