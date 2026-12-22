import './globals.css';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://looperleap.com';

export const metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'LOOPER LEAP | Premium Everyday Clothing for Little Ones',
    template: '%s | LOOPER LEAP',
  },
  description: 'Discover thoughtfully made Baby, Boys, Girls and Maternity clothing from LOOPER LEAP. Shop the India collection in INR with delivery across India.',
  applicationName: 'LOOPER LEAP',
  icons: {
    icon: [{ url: '/brand/looper-leap-neon-wordmark.webp', type: 'image/webp' }],
    shortcut: ['/brand/looper-leap-neon-wordmark.webp'],
    apple: [{ url: '/brand/looper-leap-neon-wordmark.webp', type: 'image/webp' }],
  },
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: '/',
    siteName: 'LOOPER LEAP',
    title: 'LOOPER LEAP | The Leader Of Elite',
    description: 'Thoughtfully made everyday clothing. Explore the LOOPER LEAP India collection.',
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }) {
  return <html lang="en-IN"><body>{children}</body></html>;
}
