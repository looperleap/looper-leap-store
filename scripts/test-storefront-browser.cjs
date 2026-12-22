const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const baseURL = process.env.BASE_URL || 'http://127.0.0.1:3000';
const widths = [360, 375, 390, 430, 768, 1024, 1280];
const artifacts = path.join(process.cwd(), 'browser-artifacts');
fs.mkdirSync(artifacts, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true });
  const failures = [];
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  page.on('pageerror', error => failures.push('pageerror: ' + error.message));
  page.on('console', message => {
    if (message.type() === 'error') failures.push('console: ' + message.text());
  });

  try {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 844 });
      const response = await page.goto(baseURL, { waitUntil: 'domcontentloaded', timeout: 30000 });
      if (!response || !response.ok()) throw new Error('Homepage HTTP response failed at ' + width + 'px');
      await page.locator('.ll-retail-header').waitFor({ state: 'visible' });
      await page.locator('.ll-header-search input').waitFor({ state: 'visible' });

      const layout = await page.evaluate((viewportWidth) => {
        const header = document.querySelector('.ll-retail-header');
        const logo = header.querySelector('.ll-wordmark').getBoundingClientRect();
        const search = header.querySelector('.ll-header-search').getBoundingClientRect();
        const actions = header.querySelector('.ll-header-actions').getBoundingClientRect();
        const menu = header.querySelector('.ll-mobile-menu').getBoundingClientRect();
        return {
          viewport: window.innerWidth,
          documentWidth: document.documentElement.scrollWidth,
          headerHeight: header.getBoundingClientRect().height,
          logo: { left: logo.left, right: logo.right, top: logo.top, bottom: logo.bottom },
          search: { left: search.left, right: search.right, top: search.top, bottom: search.bottom },
          actions: { left: actions.left, right: actions.right, top: actions.top, bottom: actions.bottom },
          menu: { left: menu.left, right: menu.right, top: menu.top, bottom: menu.bottom },
          headerRowAligned: viewportWidth <= 1150 ? (menu.right <= logo.left + 1 && logo.right <= actions.left + 1 && Math.abs(menu.top - logo.top) < 16 && Math.abs(logo.top - actions.top) < 16) : true,
          searchVisible: search.width > 0 && search.height > 0,
          menuVisible: getComputedStyle(header.querySelector('.ll-mobile-menu')).display !== 'none'
        };
      }, width);

      if (layout.documentWidth > width + 1) throw new Error('Horizontal overflow at ' + width + 'px: ' + JSON.stringify(layout));
      if (!layout.searchVisible) throw new Error('Header search is not visible at ' + width + 'px');
      if (!layout.headerRowAligned) throw new Error('Header menu, logo and action icons overlap or wrap at ' + width + 'px: ' + JSON.stringify(layout));
      if (width <= 1150 && !layout.menuVisible) throw new Error('Mobile/tablet menu button is hidden at ' + width + 'px');
      if (width > 1150 && layout.menuVisible) throw new Error('Desktop menu button should be hidden at ' + width + 'px');

      if (width <= 1150) {
        await page.getByRole('button', { name: 'Open categories' }).click();
        await page.locator('.ll-mobile-drawer').waitFor({ state: 'visible' });
        // Click the backdrop outside both the header and drawer, not its center which is covered by the drawer.
        await page.mouse.click(width - 8, 820);
        await page.locator('.ll-mobile-drawer').waitFor({ state: 'hidden' });
      } else {
        await page.getByRole('navigation', { name: 'Main navigation' }).waitFor({ state: 'visible' });
      }

      await page.screenshot({ path: path.join(artifacts, 'homepage-' + width + 'px.png'), fullPage: true });
      console.log('PASS viewport ' + width + 'px: ' + JSON.stringify(layout));
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(baseURL, { waitUntil: 'domcontentloaded' });
    await page.locator('.ll-header-search input').fill('cotton romper');
    await page.locator('.ll-header-search button').click();
    await page.waitForURL(url => url.pathname === '/shop' && url.searchParams.get('search') === 'cotton romper');
    await page.locator('.ll-collection-content').waitFor({ state: 'visible' });
    await page.screenshot({ path: path.join(artifacts, 'shop-search-390px.png'), fullPage: true });
    console.log('PASS header search submits the product query to /shop');

    for (const route of ['/cart', '/checkout']) {
      for (const width of [390, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        const response = await page.goto(baseURL + route, { waitUntil: 'domcontentloaded', timeout: 30000 });
        if (!response || !response.ok()) throw new Error(route + ' HTTP response failed at ' + width + 'px');
        await page.locator('.ll-retail-header').waitFor({ state: 'visible' });
        await page.locator('.ll-header-search input').waitFor({ state: 'visible' });
        const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
        if (pageWidth > width + 1) throw new Error(route + ' horizontal overflow at ' + width + 'px: ' + pageWidth);
        await page.screenshot({ path: path.join(artifacts, route.slice(1) + '-' + width + 'px.png'), fullPage: true });
        console.log('PASS ' + route + ' viewport ' + width + 'px: documentWidth=' + pageWidth);
      }
    }

    if (failures.length) throw new Error('Browser errors:\n' + failures.join('\n'));
    console.log('PASS browser checks completed for all viewports; screenshots saved to browser-artifacts/');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
