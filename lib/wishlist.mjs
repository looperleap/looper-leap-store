export const WISHLIST_STORAGE_KEY = 'looper-wishlist';
export const WISHLIST_EVENT = 'looper-wishlist-updated';
const MAX_WISHLIST_ITEMS = 100;

export function normalizeWishlistItem(product) {
  if (!product || typeof product !== 'object') return null;
  const id = typeof product.id === 'string' ? product.id.trim() : '';
  const slug = typeof product.slug === 'string' ? product.slug.trim() : '';
  if (!id && !slug) return null;
  const number = value => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  };
  const images = Array.isArray(product.image_urls)
    ? product.image_urls.filter(value => typeof value === 'string' && /^https:\/\//i.test(value)).slice(0, 8)
    : [];
  const image = typeof product.image_url === 'string' && /^https:\/\//i.test(product.image_url) ? product.image_url : '';
  return {
    id, slug,
    name: typeof product.name === 'string' ? product.name.slice(0, 180) : 'LOOPER LEAP product',
    category: typeof product.category === 'string' ? product.category.slice(0, 60) : '',
    mrp: number(product.mrp),
    sale_price: number(product.sale_price),
    image_url: image || images[0] || '',
    image_urls: images.length ? images : (image ? [image] : [])
  };
}

export function normalizeWishlist(items) {
  if (!Array.isArray(items)) return [];
  const unique = new Map();
  for (const raw of items) {
    const item = normalizeWishlistItem(raw);
    if (item) unique.set(item.id || item.slug, item);
    if (unique.size >= MAX_WISHLIST_ITEMS) break;
  }
  return [...unique.values()];
}

export function isInWishlist(items, product) {
  const target = normalizeWishlistItem(product);
  if (!target) return false;
  return normalizeWishlist(items).some(item => (target.id && item.id === target.id) || (!target.id && item.slug === target.slug));
}

export function toggleWishlistItem(items, product) {
  const current = normalizeWishlist(items);
  const target = normalizeWishlistItem(product);
  if (!target) return current;
  const index = current.findIndex(item => (target.id && item.id === target.id) || (!target.id && item.slug === target.slug));
  if (index >= 0) return current.filter((_, itemIndex) => itemIndex !== index);
  return [...current, target].slice(-MAX_WISHLIST_ITEMS);
}
