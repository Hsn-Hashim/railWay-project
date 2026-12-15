// Non-functional tests: performance, usability/accessibility and responsiveness
const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;
const { setupPage, ACCOUNTS, baseTables, future } = require('../helpers');

const PUBLIC_PAGES = ['/index.html', '/sign-in.html', '/sign-up.html'];
const signedIn = { sessionUser: { id: ACCOUNTS.user.id, email: ACCOUNTS.user.email } };

test.describe('NFT-PERF: Performance', () => {
  for (const url of PUBLIC_PAGES) {
    test(`NFT-08 ${url} is ready in under 3 seconds`, async ({ page }) => {
      await setupPage(page);
      const start = Date.now();
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      const elapsed = Date.now() - start;
      test.info().annotations.push({ type: 'load-time-ms', description: String(elapsed) });
      expect(elapsed).toBeLessThan(3000);
    });
  }

  test('NFT-09 a list of 500 trips is displayed in under 2 seconds', async ({ page }) => {
    const tables = baseTables();
    tables.trips = Array.from({ length: 500 }, (_, i) => ({
      id: `bulk-${i}`, depart: 'Riyadh', arrive: 'Dammam',
      departure_time: future(24 + i), arrival_time: future(28 + i), price: 100 + i, seats: 50, train_id: 1,
    }));
    await setupPage(page, { ...signedIn, tables });
    await page.goto('/userPage.html');
    const start = Date.now();
    await expect(page.locator('#tripsList .trip-card')).toHaveCount(500);
    const elapsed = Date.now() - start;
    test.info().annotations.push({ type: 'render-time-ms', description: String(elapsed) });
    expect(elapsed).toBeLessThan(2000);
  });

  test('NFT-10 the app still responds when the server is slow (800 ms per request)', async ({ page }) => {
    await setupPage(page, { ...signedIn, latencyMs: 800 });
    await page.goto('/userPage.html');
    await expect(page.locator('#tripsList')).toContainText('Searching...');
    await expect(page.locator('#tripsList .trip-card')).toHaveCount(3, { timeout: 10000 });
  });

  test('NFT-11 local page assets (HTML, CSS, JS, images) stay under 1 MB', async ({ page }) => {
    await setupPage(page);
    let bytes = 0;
    page.on('response', async (res) => {
      if (res.url().startsWith('http://localhost')) {
        const body = await res.body().catch(() => Buffer.alloc(0));
        bytes += body.length;
      }
    });
    await page.goto('/index.html', { waitUntil: 'load' });
    test.info().annotations.push({ type: 'page-weight-bytes', description: String(bytes) });
    expect(bytes).toBeLessThan(1024 * 1024);
  });
});

test.describe('NFT-UX: Usability and accessibility', () => {
  for (const url of PUBLIC_PAGES) {
    test(`NFT-12 ${url} has no critical accessibility problems`, async ({ page }) => {
      await setupPage(page);
      await page.goto(url);
      const results = await new AxeBuilder({ page }).analyze();
      const critical = results.violations.filter((v) => v.impact === 'critical');
      test.info().annotations.push({
        type: 'accessibility',
        description: `${results.violations.length} issues found, ${critical.length} critical`,
      });
      expect(critical.map((v) => v.id)).toEqual([]);
    });
  }

  test('NFT-13 every form field on sign-up has a visible label', async ({ page }) => {
    await setupPage(page);
    await page.goto('/sign-up.html');
    const inputs = page.locator('#signUpForm input');
    const count = await inputs.count();
    for (let i = 0; i < count; i++) {
      const label = inputs.nth(i).locator('xpath=preceding-sibling::label | ../label');
      await expect(label.first()).toBeVisible();
    }
  });
});

test.describe('NFT-RESP: Multi-platform layout', () => {
  for (const url of PUBLIC_PAGES) {
    test(`NFT-14 ${url} fits the screen without sideways scrolling`, async ({ page }) => {
      await setupPage(page);
      await page.goto(url);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    });
  }
});
