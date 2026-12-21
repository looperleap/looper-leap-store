export const INDIA_PUBLIC_PRODUCT_COLUMNS = [
  'id', 'name', 'slug', 'category', 'description',
  'mrp', 'sale_price', 'is_on_sale', 'sizes', 'image_url', 'image_urls', 'is_featured',
  'is_active', 'created_at', 'fabric_details', 'care_instructions', 'color', 'gender', 'age_group', 'item_group_id', 'product_type', 'google_product_category'
].join(',');

// Validate size-wise inventory and derive its authoritative aggregate quantity.
export function normalizeSizeStock(sizes, stockBySize) {
  if (!Array.isArray(sizes) || sizes.length === 0) return { error: 'Add at least one product size before setting size-wise stock.' };
  if (!stockBySize || typeof stockBySize !== 'object' || Array.isArray(stockBySize)) return { error: 'Size-wise stock must be an object keyed by product size.' };
  const allowed = new Set(sizes);
  const keys = Object.keys(stockBySize);
  if (keys.some(size => !allowed.has(size))) return { error: 'Size-wise stock contains a size that is not configured for this product.' };
  const normalized = {};
  let total = 0;
  for (const size of sizes) {
    if (!Object.prototype.hasOwnProperty.call(stockBySize, size) || String(stockBySize[size]).trim() === '') {
      return { error: 'Enter a stock quantity for every configured size.' };
    }
    const raw = stockBySize[size];
    const qty = typeof raw === 'number' ? raw : /^[0-9]+$/.test(String(raw).trim()) ? Number(String(raw).trim()) : NaN;
    if (!Number.isSafeInteger(qty) || qty < 0) return { error: 'Each size stock must be a whole number 0 or greater.' };
    total += qty;
    if (!Number.isSafeInteger(total)) return { error: 'Total stock exceeds the supported quantity limit.' };
    normalized[size] = qty;
  }
  return { value: normalized, total };
}

export function isValidIndianPincode(value) {
  return /^[1-9][0-9]{5}$/.test(String(value ?? '').trim());
}

export function isValidIndianMobile(value) {
  return /^[6-9][0-9]{9}$/.test(String(value ?? '').trim());
}

// Explicitly construct the public product contract. Internal stock quantities
// are converted to availability flags and never returned to the browser.
export function toStorefrontProduct(product) {
  const hasStockQty = product.stock_qty !== undefined && product.stock_qty !== null;
  const stockQty = hasStockQty ? Number(product.stock_qty) : null;
  const sizes = Array.isArray(product.sizes) ? product.sizes : [];
  const stockBySize = product.stock_by_size && typeof product.stock_by_size === 'object'
    ? product.stock_by_size
    : null;
  const suppliedInStock = typeof product.in_stock === 'boolean' ? product.in_stock : null;
  const suppliedSizeAvailability = product.size_availability &&
    typeof product.size_availability === 'object' && !Array.isArray(product.size_availability)
    ? product.size_availability
    : null;
  const sizeAvailability = suppliedSizeAvailability || (stockBySize
    ? Object.fromEntries(sizes.map(size => [size, Number(stockBySize[size] || 0) > 0]))
    : null);

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    category: product.category,
    description: product.description,
    // The current Supabase products schema has no material or tags columns.
    // Derive the searchable material from the existing fabric_details field.
    material: product.fabric_details || '',
    tags: [],
    mrp: product.mrp,
    sale_price: product.sale_price,
    is_on_sale: product.is_on_sale === true,
    sizes,
    image_url: product.image_url,
    image_urls: product.image_urls,
    is_featured: product.is_featured,
    is_active: product.is_active,
    created_at: product.created_at,
    fabric_details: product.fabric_details,
    care_instructions: product.care_instructions,
    color: product.color || '',
    gender: product.gender || '',
    age_group: product.age_group || '',
    item_group_id: product.item_group_id || '',
    product_type: product.product_type || '',
    google_product_category: product.google_product_category || '',
    in_stock: suppliedInStock !== null
      ? suppliedInStock
      : sizeAvailability
        ? Object.values(sizeAvailability).some(Boolean)
        : hasStockQty ? stockQty > 0 : null,
    size_availability: sizeAvailability
  };
}

// Archive products instead of deleting rows or image objects. Historical order
// line items keep their original product references and snapshots intact.
export function getProductArchiveUpdate() {
  return { is_active: false, is_featured: false };
}

const ORDER_UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function parseReturnRequest(body) {
  const orderId = typeof body?.order_id === 'string' ? body.order_id.trim() : '';
  const reason = typeof body?.reason === 'string' ? body.reason.trim() : '';
  if (!ORDER_UUID_PATTERN.test(orderId)) return { error: 'Enter a valid order ID.' };
  if (reason.length < 10 || reason.length > 1000) return { error: 'Return reason must be between 10 and 1,000 characters.' };
  return { orderId, reason };
}

export const ORDER_STATUS_TRANSITIONS = {
  Placed: ['Confirmed', 'Cancelled'],
  Confirmed: ['Processing', 'Cancelled'],
  Processing: ['Packed', 'Cancelled'],
  Packed: ['Shipped', 'Cancelled'],
  Shipped: ['Delivered'],
  Delivered: [],
  Cancelled: []
};

export function isValidOrderStatusTransition(current, next) {
  if (current === next) return true;
  return Array.isArray(ORDER_STATUS_TRANSITIONS[current]) &&
    ORDER_STATUS_TRANSITIONS[current].includes(next);
}

export function isValidIndianTrackingNumber(value) {
  return /^[A-Za-z0-9/-]{3,64}$/.test(String(value ?? '').trim());
}

export function normalizeCouponCode(value) {
  return typeof value === 'string' ? value.trim().toUpperCase().replace(/\s+/g, '') : '';
}

export function validateCouponDefinition(input) {
  const code = normalizeCouponCode(input?.code);
  const requestedDiscountType = input?.discount_type;
  // Keep the persisted values compatible with the existing Production CHECK constraint.
  const discountType = requestedDiscountType === 'percentage' ? 'percent'
    : requestedDiscountType === 'fixed' ? 'flat' : requestedDiscountType;
  const discountValue = Number(input?.discount_value);
  const minOrder = Number(input?.min_order ?? 0);
  const maxDiscount = input?.max_discount == null || input.max_discount === '' ? null : Number(input.max_discount);
  const perCustomerLimit = Number(input?.per_customer_limit ?? 1);
  const totalUsageLimit = input?.total_usage_limit == null || input.total_usage_limit === '' ? null : Number(input.total_usage_limit);
  const startsAt = input?.starts_at ? Date.parse(input.starts_at) : null;
  const expiresAt = input?.expires_at ? Date.parse(input.expires_at) : null;
  if (!/^[A-Z0-9_-]{3,32}$/.test(code)) return { error: 'Coupon code must contain 3–32 letters, numbers, hyphens or underscores.' };
  if (!['percent', 'flat'].includes(discountType)) return { error: 'Discount type must be percent or flat.' };
  if (!Number.isFinite(discountValue) || discountValue <= 0 || (discountType === 'percent' && discountValue > 100)) return { error: 'Enter a valid discount value.' };
  if (!Number.isFinite(minOrder) || minOrder < 0) return { error: 'Minimum order value must be zero or greater.' };
  if (maxDiscount !== null && (!Number.isFinite(maxDiscount) || maxDiscount <= 0)) return { error: 'Maximum discount must be greater than zero.' };
  if (!Number.isInteger(perCustomerLimit) || perCustomerLimit < 1 || perCustomerLimit > 100) return { error: 'Per-customer usage limit must be between 1 and 100.' };
  if (totalUsageLimit !== null && (!Number.isInteger(totalUsageLimit) || totalUsageLimit < 1)) return { error: 'Total usage limit must be a positive whole number.' };
  if (startsAt !== null && !Number.isFinite(startsAt)) return { error: 'Start date is invalid.' };
  if (expiresAt !== null && !Number.isFinite(expiresAt)) return { error: 'End date is invalid.' };
  if (startsAt !== null && expiresAt !== null && startsAt >= expiresAt) return { error: 'End date must be after the start date.' };
  const allowedCategories = ['Baby', 'Boys', 'Girls', 'Maternity'];
  const categories = Array.isArray(input?.eligible_categories) ? [...new Set(input.eligible_categories)] : [];
  if (categories.some(category => !allowedCategories.includes(category))) return { error: 'One or more eligible categories are invalid.' };
  const productIds = Array.isArray(input?.eligible_product_ids) ? [...new Set(input.eligible_product_ids)] : [];
  if (productIds.some(id => !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))) return { error: 'One or more eligible product IDs are invalid.' };
  return {
    value: {
      code, discount_type: discountType, discount_value: discountValue,
      min_order: minOrder, max_discount: maxDiscount,
      per_customer_limit: perCustomerLimit, total_usage_limit: totalUsageLimit,
      starts_at: input?.starts_at || null, expires_at: input?.expires_at || null,
      eligible_categories: categories, eligible_product_ids: productIds,
      active: input?.active !== false
    }
  };
}

export function calculateCouponDiscount({ discount_type, discount_value, max_discount, eligible_subtotal }) {
  const subtotal = Number(eligible_subtotal);
  const value = Number(discount_value);
  if (!Number.isFinite(subtotal) || subtotal <= 0 || !Number.isFinite(value) || value <= 0) return 0;
  const raw = (discount_type === 'percent' || discount_type === 'percentage') ? subtotal * value / 100
    : (discount_type === 'flat' || discount_type === 'fixed') ? value : 0;
  const capped = max_discount == null ? raw : Math.min(raw, Number(max_discount));
  return Math.max(0, Math.min(subtotal, Number(capped.toFixed(2))));
}


// All customer-facing product prices are formatted as Indian Rupees.
export function formatINR(value) {
  const amount = Number(value);
  const safeAmount = Number.isFinite(amount) && amount >= 0 ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2,
  }).format(safeAmount);
}


export const CUSTOMER_CANCELLABLE_ORDER_STATUSES = ['Placed', 'Confirmed', 'Processing', 'Packed'];

export function canCustomerCancelOrder(status) {
  return CUSTOMER_CANCELLABLE_ORDER_STATUSES.includes(String(status || ''));
}


const INDIAN_STATE_CODES = {"andhra pradesh":"37","arunachal pradesh":"12","assam":"18","bihar":"10","chhattisgarh":"22","goa":"30","gujarat":"24","haryana":"06","himachal pradesh":"02","jharkhand":"20","karnataka":"29","kerala":"32","madhya pradesh":"23","maharashtra":"27","manipur":"14","meghalaya":"17","mizoram":"15","nagaland":"13","odisha":"21","punjab":"03","rajasthan":"08","sikkim":"11","tamil nadu":"33","telangana":"36","tripura":"16","uttar pradesh":"09","uttarakhand":"05","west bengal":"19","andaman and nicobar islands":"35","chandigarh":"04","dadra and nagar haveli and daman and diu":"26","delhi":"07","jammu and kashmir":"01","ladakh":"38","lakshadweep":"31","puducherry":"34"};

export function getIndianStateCode(value) {
  const key = String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return INDIAN_STATE_CODES[key] || null;
}


export function isValidHsnCode(value) {
  return /^(?:[0-9]{4}|[0-9]{6}|[0-9]{8})$/.test(String(value ?? '').trim());
}

export const INDIAN_GST_RATES = [0, 0.1, 0.25, 1.5, 3, 5, 6, 12, 18, 28];

export function isValidGstRate(value) {
  const rate = Number(value);
  return Number.isFinite(rate) && INDIAN_GST_RATES.includes(Number(rate.toFixed(2)));
}

export const RETURN_STATUS_TRANSITIONS = {
  Requested: ['Approved', 'Rejected'],
  Approved: ['Received', 'Rejected'],
  Received: ['Refunded'],
  Rejected: [],
  Refunded: []
};
export function isValidReturnStatusTransition(current, next) {
  return current === next || (Array.isArray(RETURN_STATUS_TRANSITIONS[current]) && RETURN_STATUS_TRANSITIONS[current].includes(next));
}
export function parseRefundSettlement(body, orderTotal) {
  const amount = Number(body?.refund_amount);
  const method = typeof body?.refund_method === 'string' ? body.refund_method.trim().toUpperCase() : '';
  const reference = typeof body?.refund_reference === 'string' ? body.refund_reference.trim() : '';
  const note = typeof body?.refund_note === 'string' ? body.refund_note.trim().slice(0, 500) : '';
  if (!Number.isFinite(amount) || amount <= 0 || amount > Number(orderTotal || 0)) return { error: 'Refund amount must be greater than zero and cannot exceed the order total.' };
  if (!['RAZORPAY', 'BANK_TRANSFER', 'UPI', 'COD_MANUAL'].includes(method)) return { error: 'Select a valid refund settlement method.' };
  if (!/^[A-Za-z0-9._:/-]{4,100}$/.test(reference)) return { error: 'Enter a valid refund transaction or settlement reference (4–100 characters).' };
  return { refund_amount: Math.round(amount * 100) / 100, refund_method: method, refund_reference: reference, refund_note: note };
}
