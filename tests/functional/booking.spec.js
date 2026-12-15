// Functional tests: discovering trips and booking tickets (requirements b, c)
const { test, expect } = require('@playwright/test');
const { setupPage, getCalls, ACCOUNTS } = require('../helpers');

const signedIn = { sessionUser: { id: ACCOUNTS.user.id, email: ACCOUNTS.user.email } };

test.describe('FT-TRIPS: Discover available trips', () => {
  test('FT-10 all available trips are listed after login', async ({ page }) => {
    await setupPage(page, signedIn);
    await page.goto('/userPage.html');
    await expect(page.locator('#tripsList .trip-card')).toHaveCount(3);
    await expect(page.locator('#head')).toHaveText('Available Trips');
  });

  test('FT-11 filtering by departure and arrival shows only matching trips', async ({ page }) => {
    await setupPage(page, signedIn);
    await page.goto('/userPage.html');
    await page.selectOption('#departSelect', 'Riyadh');
    await page.selectOption('#arriveSelect', 'Jeddah');
    await page.click('#tripFilters button');
    const cards = page.locator('#tripsList .trip-card');
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toContainText('Riyadh ➔ Jeddah');
  });

  test('FT-12 a route with no trips shows a clear message', async ({ page }) => {
    await setupPage(page, signedIn);
    await page.goto('/userPage.html');
    await page.selectOption('#departSelect', 'Abha');
    await page.click('#tripFilters button');
    await expect(page.locator('#tripsList')).toContainText('No trips found.');
  });
});

test.describe('FT-BOOK: Request and manage reservations', () => {
  test('FT-13 booking a trip creates a ticket and reduces the free seats by one', async ({ page }) => {
    const { alerts } = await setupPage(page, signedIn);
    await page.goto('/userPage.html');
    await page.locator('.trip-card', { hasText: 'Riyadh ➔ Dammam' }).locator('button').click();
    await expect.poll(() => alerts.length).toBe(1);
    expect(alerts[0]).toContain('booked');

    const calls = await getCalls(page);
    const insert = calls.find((c) => c.table === 'tickets' && c.op === 'insert');
    expect(insert.payload[0]).toMatchObject({ user_id: 'u-1', trip_id: 't-1', depart: 'Riyadh', arrive: 'Dammam' });
    const seatUpdate = calls.find((c) => c.table === 'trips' && c.op === 'update');
    expect(seatUpdate.payload).toEqual({ seats: 19 });
  });

  test('FT-14 a full trip cannot be booked', async ({ page }) => {
    const { alerts } = await setupPage(page, signedIn);
    await page.goto('/userPage.html');
    await page.locator('.trip-card', { hasText: 'Jeddah ➔ Makkah' }).locator('button').click();
    await expect.poll(() => alerts.length).toBe(1);
    expect(alerts[0]).toContain('No Available seats');
    const calls = await getCalls(page);
    expect(calls.some((c) => c.table === 'tickets' && c.op === 'insert')).toBeFalsy();
  });

  test('FT-15 cancelling a ticket deletes it and gives the seat back', async ({ page }) => {
    await setupPage(page, signedIn);
    await page.goto('/userPage.html');
    await expect(page.locator('#tripsList .trip-card')).toHaveCount(3);
    await page.click('.nav-link a:has-text("Active Booking")');
    await expect(page.locator('#head')).toHaveText('My Tickets');
    await page.locator('.trip-card button', { hasText: 'Delete' }).click();
    await expect(page.locator('#Container')).toContainText("You don't active tickets now.");

    const calls = await getCalls(page);
    expect(calls.some((c) => c.table === 'tickets' && c.op === 'delete')).toBeTruthy();
    const seatUpdate = calls.find((c) => c.table === 'trips' && c.op === 'update');
    expect(seatUpdate.payload).toEqual({ seats: 21 });
  });
});
