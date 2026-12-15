// Functional tests: tracking trips from the user account (requirement e)
const { test, expect } = require('@playwright/test');
const { setupPage, getCalls, ACCOUNTS } = require('../helpers');

const signedIn = { sessionUser: { id: ACCOUNTS.user.id, email: ACCOUNTS.user.email } };

test.describe('FT-TRACK: Track trips from the user account', () => {
  test('FT-16 "My Tickets" shows only upcoming tickets', async ({ page }) => {
    await setupPage(page, signedIn);
    await page.goto('/userPage.html');
    await expect(page.locator('#tripsList .trip-card')).toHaveCount(3);
    await page.click('.nav-link a:has-text("Active Booking")');
    const cards = page.locator('#Container .trip-card');
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toContainText('Riyadh ➔ Dammam');
  });

  test('FT-17 booking history shows only completed trips', async ({ page }) => {
    await setupPage(page, signedIn);
    await page.goto('/userPage.html');
    await expect(page.locator('#tripsList .trip-card')).toHaveCount(3);
    await page.click('.nav-link a:has-text("Booking History")');
    await expect(page.locator('#head')).toHaveText('My Ticket History');
    const cards = page.locator('#Container .trip-card');
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toContainText('Riyadh ➔ Jeddah');
  });

  test('FT-18 viewing a ticket opens its QR code', async ({ page }) => {
    await setupPage(page, signedIn);
    await page.goto('/userPage.html');
    await expect(page.locator('#tripsList .trip-card')).toHaveCount(3);
    await page.click('.nav-link a:has-text("Active Booking")');
    await page.locator('.trip-card button', { hasText: 'View Ticket' }).click();
    await expect(page.locator('#qrPopup')).toBeVisible();
    await expect(page.locator('#qrcodeBox')).toHaveAttribute('data-qr', 'k-1');
  });

  test('FT-19 rider can update their profile', async ({ page }) => {
    const { alerts } = await setupPage(page, signedIn);
    await page.goto('/userPage.html');
    await expect(page.locator('#tripsList .trip-card')).toHaveCount(3);
    await page.click('.nav-link a:has-text("Profile")');
    await expect(page.locator('#edit-name')).toHaveValue('Test Rider');
    await page.fill('#edit-phone', '0559999999');
    await page.click('#editProfileForm button[type=submit]');
    await expect.poll(() => alerts.length).toBe(1);
    const calls = await getCalls(page);
    const update = calls.find((c) => c.table === 'user' && c.op === 'update');
    expect(update.payload.phone).toBe('0559999999');
  });

  test('FT-20 logging out ends the session', async ({ page }) => {
    await setupPage(page, signedIn);
    await page.goto('/userPage.html');
    await page.click('#logOut');
    await expect(page).toHaveURL(/sign-in\.html$/);
  });
});
