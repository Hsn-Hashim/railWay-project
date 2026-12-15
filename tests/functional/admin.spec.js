// Functional tests: admin dashboard, trip, train and customer management
const { test, expect } = require('@playwright/test');
const { setupPage, getCalls, ACCOUNTS } = require('../helpers');

const asAdmin = { sessionUser: { id: ACCOUNTS.admin.id, email: ACCOUNTS.admin.email } };

async function openAdmin(page, extra = {}) {
  const ctx = await setupPage(page, { ...asAdmin, ...extra });
  await page.goto('/adminPage.html');
  await expect(page.locator('#head')).toHaveText('Admin Dashboard Statistics');
  return ctx;
}

test.describe('FT-ADMIN: Admin management', () => {
  test('FT-21 dashboard shows the total number of users, trips and tickets', async ({ page }) => {
    await openAdmin(page);
    const container = page.locator('#Container');
    await expect(container).toContainText('Users');
    await expect(container.locator('.trip-card').first()).toContainText('1');
  });

  test('FT-22 trips management lists every trip with its train name', async ({ page }) => {
    await openAdmin(page);
    await page.click('.nav-link a:has-text("Trips")');
    await expect(page.locator('#head')).toHaveText('Trips Management');
    const cards = page.locator('#tripsGrid .trip-card');
    await expect(cards).toHaveCount(3);
    await expect(cards.first()).toContainText('Haramain 1');
  });

  test('FT-23 admin adds a new trip', async ({ page }) => {
    const { alerts } = await openAdmin(page);
    await page.click('.nav-link a:has-text("Trips")');
    await page.click('text=Add new trip');
    await page.selectOption('#add-depart', 'Abha');
    await page.selectOption('#add-arrive', 'Riyadh');
    await page.selectOption('#add-train', '1');
    await page.fill('#add-price', '300');
    await page.fill('#add-departure-time', '2030-01-10T08:00');
    await page.fill('#add-arrival-time', '2030-01-10T14:00');
    await page.click('#addTripForm button[type=submit]');
    await expect.poll(() => alerts.length).toBe(1);
    expect(alerts[0]).toContain('executed');

    const calls = await getCalls(page);
    const insert = calls.find((c) => c.table === 'trips' && c.op === 'insert');
    expect(insert.payload[0]).toMatchObject({ depart: 'Abha', arrive: 'Riyadh', price: '300', train_id: '1', seats: '100' });
  });

  test('FT-24 a train under maintenance cannot be assigned to a trip', async ({ page }) => {
    const { alerts } = await openAdmin(page);
    await page.click('.nav-link a:has-text("Trips")');
    await page.click('text=Add new trip');
    await page.selectOption('#add-depart', 'Abha');
    await page.selectOption('#add-arrive', 'Riyadh');
    await page.selectOption('#add-train', '2');
    await page.fill('#add-price', '300');
    await page.fill('#add-departure-time', '2030-01-10T08:00');
    await page.fill('#add-arrival-time', '2030-01-10T14:00');
    await page.click('#addTripForm button[type=submit]');
    await expect.poll(() => alerts.length).toBe(1);
    const calls = await getCalls(page);
    expect(calls.some((c) => c.table === 'trips' && c.op === 'insert')).toBeFalsy();
  });

  test('FT-25 admin deletes a trip after confirming', async ({ page }) => {
    await openAdmin(page);
    await page.click('.nav-link a:has-text("Trips")');
    await page.locator('#tripsGrid .trip-card').first().locator('button', { hasText: 'Delete' }).click();
    await expect(page.locator('#deleteConfirmModal')).toBeVisible();
    await page.click('#confirmDeleteBtn');
    await expect(page.locator('#tripsGrid .trip-card')).toHaveCount(2);
  });

  test('FT-26 admin sends a train to maintenance', async ({ page }) => {
    await openAdmin(page);
    await page.click('.nav-link a:has-text("Trains")');
    await expect(page.locator('#head')).toHaveText('Trains Management');
    await page.locator('button', { hasText: 'Send to maintenance' }).first().click();
    await expect.poll(async () => {
      const calls = await getCalls(page);
      return calls.some((c) => c.table === 'trains' && c.op === 'update');
    }).toBeTruthy();
  });

  test('FT-27 admin opens the customers list', async ({ page }) => {
    await openAdmin(page);
    await page.click('.nav-link a:has-text("Customers")');
    await expect(page.locator('#Container')).toContainText('Test Rider');
  });
});
