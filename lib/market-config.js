export const MARKET_CONFIG = Object.freeze({
  IN: Object.freeze({
    code: 'IN',
    name: 'India',
    currency: 'INR',
    locale: 'en-IN',
    symbol: '₹',
    catalogueEnabled: true,
    checkoutEnabled: true,
    paymentMethods: ['COD', 'RAZORPAY'],
    checkoutNotice: null,
    taxNotice: 'Applicable Indian taxes are handled according to the seller invoice and current tax configuration.'
  }),
  AE: Object.freeze({
    code: 'AE',
    name: 'United Arab Emirates',
    currency: 'AED',
    locale: 'en-AE',
    symbol: 'AED ',
    catalogueEnabled: true,
    checkoutEnabled: false,
    paymentMethods: [],
    checkoutNotice: 'UAE catalogue browsing and AED pricing are available. Ordering will open after UAE payment, shipping, tax and legal setup is completed.',
    taxNotice: 'Any UAE VAT, import duties and other charges must be confirmed before international checkout is enabled.'
  }),
  SA: Object.freeze({
    code: 'SA',
    name: 'Saudi Arabia',
    currency: 'SAR',
    locale: 'en-SA',
    symbol: 'SAR ',
    catalogueEnabled: true,
    checkoutEnabled: false,
    paymentMethods: [],
    checkoutNotice: 'Saudi Arabia catalogue browsing and SAR pricing are available. Ordering will open after Saudi payment, shipping, tax and legal setup is completed.',
    taxNotice: 'Any Saudi VAT, import duties and other charges must be confirmed before international checkout is enabled.'
  })
});

export function normalizeMarketCode(value) {
  const code = typeof value === 'string' ? value.trim().toUpperCase() : '';
  return Object.hasOwn(MARKET_CONFIG, code) ? code : null;
}

export function getMarketFromRequest(request) {
  const cookieCode = request?.cookies?.get('ll-country')?.value;
  return normalizeMarketCode(cookieCode) || 'IN';
}

export function getPublicMarket(market) {
  return {
    code: market.code,
    name: market.name,
    currency: market.currency,
    locale: market.locale,
    symbol: market.symbol,
    catalogueEnabled: market.catalogueEnabled,
    checkoutEnabled: market.checkoutEnabled,
    paymentMethods: [...market.paymentMethods],
    checkoutNotice: market.checkoutNotice,
    taxNotice: market.taxNotice
  };
}
