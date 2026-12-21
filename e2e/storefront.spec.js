import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      if (!sessionStorage.getItem('__ll-ga4-test-initialized')) {
        localStorage.setItem('ll-analytics-consent', 'denied');
        sessionStorage.setItem('__ll-ga4-test-initialized', '1');
      }
    } catch {}
  });
});

test.describe('India storefront public smoke tests', () => {
  test('homepage renders the LOOPER LEAP storefront', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/LOOPER LEAP/i);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Little comfort.');
    await expect(page.getByRole('link', { name: /EXPLORE THE COLLECTION/i })).toHaveAttribute('href', '/shop');
  });

  test('customer can open the Baby collection', async ({ page }) => {
    await page.goto('/');
    await page.locator('a[href="/shop?category=Baby"]').first().click();
    await expect(page).toHaveURL(/\/shop\?category=Baby/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Baby Collection');
  });

  test('customer can submit a product search', async ({ page }) => {
    await page.goto('/shop');
    const search = page.getByRole('searchbox', { name: 'Search products' });
    await search.fill('cotton');
    await page.getByRole('button', { name: 'SEARCH' }).click();
    await expect(page).toHaveURL(/search=cotton/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('The Collection');
  });

  test('mobile category drawer opens and exposes India storefront categories', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Open categories' }).click();
    const drawer = page.locator('.ll-mobile-drawer');
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole('link', { name: /Baby/ }).first()).toBeVisible();
    await expect(drawer.getByRole('link', { name: /Boys/ }).first()).toBeVisible();
    await expect(drawer.getByRole('link', { name: /Girls/ }).first()).toBeVisible();
  });
});

test.describe('SEO crawl controls', () => {
  test('robots.txt blocks private customer routes and advertises product sitemaps', async ({ request }) => {
    const response = await request.get('/robots.txt');
    expect(response.ok()).toBeTruthy();
    const body = await response.text();
    expect(body).toContain('Disallow: /api/');
    expect(body).not.toContain('Disallow: /account');
    expect(body).not.toContain('Disallow: /cart');
    expect(body).not.toContain('Disallow: /checkout');
    expect(body).toContain('/product-sitemap/1.xml');
    expect(body).toContain('/product-sitemap/2.xml');
  });

  test('public sitemap excludes account and order tracking pages', async ({ request }) => {
    const response = await request.get('/sitemap.xml');
    expect(response.ok()).toBeTruthy();
    const body = await response.text();
    expect(body).toContain('/shop');
    expect(body).not.toContain('/account');
    expect(body).not.toContain('/track-order');
    expect(body).not.toContain('/checkout');
  });

  test('product sitemap endpoint returns valid XML', async ({ request }) => {
    const response = await request.get('/product-sitemap/1.xml');
    expect(response.ok()).toBeTruthy();
    expect(response.headers()['content-type']).toContain('application/xml');
    expect(await response.text()).toContain('<urlset');
  });
});

test.describe('Category SEO metadata', () => {
  test('Baby category has a unique India-focused title and canonical URL', async ({ page }) => {
    await page.goto('/shop?category=Baby');
    await expect(page).toHaveTitle(/Baby Wear & Infant Clothing in India/i);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(canonical).toContain('/shop?category=Baby');
    const robots = await page.locator('meta[name="robots"]').getAttribute('content');
    expect(robots || '').not.toContain('noindex');
  });

  test('search result pages are excluded from indexing', async ({ page }) => {
    await page.goto('/shop?search=cotton');
    const robots = await page.locator('meta[name="robots"]').getAttribute('content');
    expect(robots || '').toContain('noindex');
  });
});

test.describe('Password recovery entry points', () => {
  test('customer can reach the secure reset-link request form', async ({ page }) => {
    await page.goto('/account');
    await page.getByRole('button', { name: 'Login', exact: true }).click();
    await page.getByRole('button', { name: 'Forgot password?' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Reset your password');
    await expect(page.getByRole('button', { name: 'Send reset link' })).toBeVisible();
  });

  test('customer and admin reset pages render without exposing recovery tokens', async ({ page }) => {
    await page.goto('/reset-password');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Create a new password');
    await page.goto('/admin/reset-password');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Create a new password');
    await expect(page).not.toHaveURL(/token_hash=|access_token=/i);
  });

  test('admin login exposes a password recovery action', async ({ page }) => {
    await page.goto('/admin');
    await expect(page.getByRole('button', { name: 'Forgot admin password?' })).toBeVisible();
  });
});

test('private customer and admin routes carry noindex metadata', async ({ page }) => {
  const privateRoutes = [
    '/account',
    '/cart',
    '/checkout',
    '/track-order',
    '/wishlist',
    '/admin',
    '/reset-password',
    '/admin/reset-password',
  ];
  for (const route of privateRoutes) {
    await page.goto(route);
    const robots = await page.locator('meta[name="robots"]').getAttribute('content');
    expect(robots || '', route + ' must be noindex').toContain('noindex');
  }
});

test('GA4 stays disabled until consent and privacy settings can be reopened', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('script[src*="googletagmanager.com/gtag/js"]')).toHaveCount(0);
  await page.evaluate(() => localStorage.removeItem('ll-analytics-consent'));
  await page.reload();
  await expect(page.getByRole('dialog', { name: 'Analytics privacy preferences' })).toBeVisible();
  await page.getByRole('button', { name: 'Reject analytics' }).click();
  await expect(page.locator('script[src*="googletagmanager.com/gtag/js"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Privacy settings' }).click();
  await expect(page.getByRole('dialog', { name: 'Analytics privacy preferences' })).toBeVisible();
  await page.getByRole('button', { name: 'Reject analytics' }).click();
});
