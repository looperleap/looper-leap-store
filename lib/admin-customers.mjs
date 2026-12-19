export const CUSTOMER_PAGE_SIZE_DEFAULT = 25;
export const CUSTOMER_PAGE_SIZE_MAX = 100;
export const CUSTOMER_PAGE_MAX = 100000;
export const CUSTOMER_SEARCH_MAX_LENGTH = 100;
export const CUSTOMER_SORT_FIELDS = ['created_at', 'email', 'name'];
export const CUSTOMER_SORT_DIRECTIONS = ['asc', 'desc'];
export const CUSTOMER_EMAIL_STATUSES = ['all', 'verified', 'pending'];

export function parseCustomerListParams(searchParams) {
  const get = (key) => searchParams?.get?.(key) ?? null;
  const rawPage = get('page');
  const rawPageSize = get('page_size');
  const page = rawPage === null ? 1 : Number(rawPage);
  const pageSize = rawPageSize === null ? CUSTOMER_PAGE_SIZE_DEFAULT : Number(rawPageSize);
  const search = String(get('search') ?? '').trim();
  const sortBy = String(get('sort_by') ?? 'created_at');
  const sortDirection = String(get('sort_direction') ?? 'desc').toLowerCase();
  const emailStatus = String(get('email_status') ?? 'all').toLowerCase();

  if (!Number.isSafeInteger(page) || page < 1 || page > CUSTOMER_PAGE_MAX) {
    return { error: 'Page must be a whole number between 1 and 100000.' };
  }
  if (!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > CUSTOMER_PAGE_SIZE_MAX) {
    return { error: 'Page size must be a whole number between 1 and 100.' };
  }
  if (search.length > CUSTOMER_SEARCH_MAX_LENGTH) {
    return { error: 'Search must be 100 characters or fewer.' };
  }
  if (!CUSTOMER_SORT_FIELDS.includes(sortBy)) {
    return { error: 'Sort field must be created_at, email or name.' };
  }
  if (!CUSTOMER_SORT_DIRECTIONS.includes(sortDirection)) {
    return { error: 'Sort direction must be asc or desc.' };
  }
  if (!CUSTOMER_EMAIL_STATUSES.includes(emailStatus)) {
    return { error: 'Email status must be all, verified or pending.' };
  }

  return { value: { page, pageSize, search, sortBy, sortDirection, emailStatus } };
}
