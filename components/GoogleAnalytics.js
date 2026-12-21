'use client';

import Script from 'next/script';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || '';
const VALID_GA_ID = /^G-[A-Z0-9]+$/.test(GA_ID);

function ensureGtagQueue() {
  if (typeof window === 'undefined') return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function gtagQueue() {
    window.dataLayer.push(arguments);
  };
}

export default function GoogleAnalytics() {
  const pathname = usePathname();
  const [consent, setConsent] = useState(null);
  const [scriptReady, setScriptReady] = useState(false);

  useEffect(() => {
    if (!VALID_GA_ID) return;
    try {
      const saved = window.localStorage.getItem('ll-analytics-consent');
      if (saved === 'granted') {
        ensureGtagQueue();
        window.__llAnalyticsConsent = true;
        setConsent('granted');
      } else if (saved === 'denied') {
        window.__llAnalyticsConsent = false;
        setConsent('denied');
      } else {
        window.__llAnalyticsConsent = false;
        setConsent('pending');
      }
    } catch {
      window.__llAnalyticsConsent = false;
      setConsent('pending');
    }
  }, []);

  useEffect(() => {
    if (consent !== 'granted' || !scriptReady || typeof window.gtag !== 'function') return;
    window.gtag('event', 'page_view', {
      page_path: pathname,
      page_location: window.location.origin + pathname,
    });
  }, [consent, scriptReady, pathname]);

  function chooseConsent(value) {
    const granted = value === 'granted';
    try { window.localStorage.setItem('ll-analytics-consent', value); } catch {}
    window.__llAnalyticsConsent = granted;
    if (granted) ensureGtagQueue();
    if (typeof window.gtag === 'function') {
      window.gtag('consent', 'update', {
        analytics_storage: granted ? 'granted' : 'denied',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      });
    }
    setConsent(value);
  }

  function openPrivacySettings() {
    try { window.localStorage.removeItem('ll-analytics-consent'); } catch {}
    window.__llAnalyticsConsent = false;
    if (typeof window.gtag === 'function') {
      window.gtag('consent', 'update', {
        analytics_storage: 'denied',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      });
    }
    setConsent('pending');
  }

  if (!VALID_GA_ID || consent === null) return null;

  return (
    <>
      {consent === 'granted' && (
        <>
          <Script id="ll-ga4-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];window.gtag=window.gtag||function(){window.dataLayer.push(arguments)};window.gtag('js',new Date());window.gtag('consent','update',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});window.gtag('config',${JSON.stringify(GA_ID)},{send_page_view:false,page_location:window.location.origin+window.location.pathname});`}
          </Script>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
            strategy="afterInteractive"
            onLoad={() => setScriptReady(true)}
          />
        </>
      )}
      {consent === 'pending' && (
        <aside role="dialog" aria-label="Analytics privacy preferences" style={{ position: 'fixed', zIndex: 10000, left: 12, right: 12, bottom: 12, maxWidth: 560, margin: '0 auto', padding: 18, border: '1px solid #d9e1e5', borderRadius: 12, background: '#fff', color: '#17212b', boxShadow: '0 8px 32px rgba(0,0,0,.16)' }}>
          <strong>Privacy preferences</strong>
          <p style={{ margin: '8px 0 14px', fontSize: 13, lineHeight: 1.55 }}>
            Allow analytics cookies to help us understand product views, shopping activity and store performance. Advertising personalization remains disabled.
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" onClick={() => chooseConsent('granted')} style={{ padding: '9px 14px', border: '1px solid #17212b', borderRadius: 6, background: '#17212b', color: '#fff', fontWeight: 700 }}>Accept analytics</button>
            <button type="button" onClick={() => chooseConsent('denied')} style={{ padding: '9px 14px', border: '1px solid #aeb8c0', borderRadius: 6, background: '#fff', color: '#17212b', fontWeight: 700 }}>Reject analytics</button>
          </div>
        </aside>
      )}
      {consent !== 'pending' && (
        <button type="button" onClick={openPrivacySettings} aria-label="Open privacy settings" style={{ position: 'fixed', zIndex: 9998, right: 12, bottom: 12, padding: '7px 10px', border: '1px solid #aeb8c0', borderRadius: 6, background: '#fff', color: '#17212b', fontSize: 11 }}>
          Privacy settings
        </button>
      )}
    </>
  );
}
