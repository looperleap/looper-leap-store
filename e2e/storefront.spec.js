import { test, expect } from '@playwright/test';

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
    expect(body).toContain('Disallow: /account');
    expect(body).toContain('Disallow: /cart');
    expect(body).toContain('Disallow: /checkout');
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
