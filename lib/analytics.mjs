const ALLOWED_EVENTS = new Set([
  'view_item_list',
  'view_item',
  'add_to_cart',
  'begin_checkout',
  'purchase',
]);

function safeText(value, maxLength = 120) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function safeItems(items) {
  if (!Array.isArray(items)) return [];
  return items.slice(0, 100).map((item) => {
    const result = { item_brand: 'LOOPER LEAP' };
    const id = safeText(item?.item_id || item?.id, 120);
    const name = safeText(item?.item_name || item?.name, 150);
    const category = safeText(item?.item_category || item?.category, 80);
    const variant = safeText(item?.item_variant || item?.size, 60);
    const price = Number(item?.price);
    const quantity = Number(item?.quantity);
    if (id) result.item_id = id;
    if (name) result.item_name = name;
    if (category) result.item_category = category;
    if (variant) result.item_variant = variant;
    if (Number.isFinite(price) && price >= 0) result.price = price;
    if (Number.isInteger(quantity) && quantity > 0) result.quantity = quantity;
    return result;
  }).filter((item) => item.item_id || item.item_name);
}

function hasAnalyticsConsent() {
  if (typeof window === 'undefined') return false;
  if (window.__llAnalyticsConsent === true) return true;
  try {
    const granted = window.localStorage.getItem('ll-analytics-consent') === 'granted';
    window.__llAnalyticsConsent = granted;
    return granted;
  } catch {
    return false;
  }
}

function ensureGtagQueue() {
  if (typeof window === 'undefined') return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function gtagQueue() {
    window.dataLayer.push(arguments);
  };
}

const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || '';
const VALID_GA_ID = /^G-[A-Z0-9]+$/.test(GA_ID);

export function buildAnalyticsPayload(eventName, params = {}) {
  if (!ALLOWED_EVENTS.has(eventName)) return null;
  const payload = { currency: 'INR' };
  const value = Number(params.value);
  if (Number.isFinite(value) && value >= 0) payload.value = value;
  if (eventName === 'purchase') {
    const transactionId = safeText(params.transaction_id, 120);
    if (!transactionId) return null;
    payload.transaction_id = transactionId;
  }
  const listId = safeText(params.item_list_id, 80);
  const listName = safeText(params.item_list_name, 100);
  if (listId) payload.item_list_id = listId;
  if (listName) payload.item_list_name = listName;
  const items = safeItems(params.items);
  if (items.length) payload.items = items;
  return payload;
}

export function trackEcommerceEvent(eventName, params = {}) {
  if (!VALID_GA_ID || !hasAnalyticsConsent()) return false;
  const payload = buildAnalyticsPayload(eventName, params);
  if (!payload) return false;
  ensureGtagQueue();
  if (typeof window.gtag !== 'function') return false;
  // The payload builder only permits public product and transaction fields.
  window.gtag('event', eventName, payload);
  return true;
}

export function trackPurchaseOnce(transactionId, params = {}) {
  const id = safeText(String(transactionId || ''), 120);
  if (!id || !hasAnalyticsConsent()) return false;
  const key = 'll-ga4-purchase-' + id;
  try {
    if (window.localStorage.getItem(key)) return false;
  } catch {}
  const sent = trackEcommerceEvent('purchase', { ...params, transaction_id: id });
  if (sent) {
    try { window.localStorage.setItem(key, '1'); } catch {}
  }
  return sent;
}
