// Non-functional tests: security and access control
// Covers the access-control contingency added to adminHomeScreen.js in Phase 2.
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { setupPage, getCalls, ACCOUNTS } = require('../helpers');

const ROOT = path.join(__dirname, '..', '..');

test.describe('NFT-SEC: Security and access control', () => {
  test('NFT-01 admin page without a session shows the security alert and hides admin data', async ({ page }) => {
    await setupPage(page, { sessionUser: null });
    await page.goto('/adminPage.html');
    await expect(page.getByText('Security Alert: Access Denied')).toBeVisible();
    await expect(page.locator('#Container')).toHaveCount(0);
    await expect(page.locator('body')).toContainText('Unauthenticated Access Attempt');
  });

  test('NFT-02 a rider who opens the admin page is signed out and the attempt is logged', async ({ page }) => {
    await setupPage(page, { sessionUser: { id: ACCOUNTS.user.id, email: ACCOUNTS.user.email } });
    await page.goto('/adminPage.html');
    await expect(page.getByText('Security Alert: Access Denied')).toBeVisible();
    await expect(page.locator('body')).toContainText('Unauthorized Role Escalation');

    const logs = await page.evaluate(() => JSON.parse(localStorage.getItem('railway_security_incident_logs') || '[]'));
    expect(logs.length).toBeGreaterThan(0);
    expect(logs.at(-1)).toMatchObject({ risk_id: 'R3', user_id: ACCOUNTS.user.id });

    const calls = await getCalls(page);
    expect(calls.some((c) => c.auth === 'signOut')).toBeTruthy();
  });

  test('NFT-03 blocked visitors are redirected back to sign-in', async ({ page }) => {
    await setupPage(page, { sessionUser: null });
    await page.goto('/adminPage.html');
    await page.waitForURL(/sign-in\.html$/, { timeout: 6000 });
  });

  test('NFT-04 user page without a session redirects to sign-in', async ({ page }) => {
    await setupPage(page, { sessionUser: null });
    await page.goto('/userPage.html');
    await expect(page).toHaveURL(/sign-in\.html$/);
  });

  test('NFT-05 an admin account without a rider profile is kept out of the user page', async ({ page }) => {
    const { alerts } = await setupPage(page, { sessionUser: { id: ACCOUNTS.admin.id, email: ACCOUNTS.admin.email } });
    await page.goto('/userPage.html');
    await expect(page).toHaveURL(/sign-in\.html$/);
    expect(alerts.length).toBe(1);
  });

  test('NFT-06 password fields hide what is typed', async ({ page }) => {
    await setupPage(page);
    await page.goto('/sign-in.html');
    await expect(page.locator('#user-pass')).toHaveAttribute('type', 'password');
    await expect(page.locator('#admin-pass')).toHaveAttribute('type', 'password');
    await page.goto('/sign-up.html');
    await expect(page.locator('#reg-pass')).toHaveAttribute('type', 'password');
  });

  test('NFT-07 only the public (anon) Supabase key is shipped to the browser', async () => {
    const jsFiles = fs.readdirSync(ROOT).filter((f) => f.endsWith('.js'));
    const jwtPattern = /eyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/g;
    for (const file of jsFiles) {
      const source = fs.readFileSync(path.join(ROOT, file), 'utf8');
      for (const token of source.match(jwtPattern) || []) {
        const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
        expect(payload.role, `${file} must not contain a privileged key`).toBe('anon');
      }
    }
  });
});
