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
