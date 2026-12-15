// Functional tests: rider registration and sign-in (requirement a)
const { test, expect } = require('@playwright/test');
const { setupPage, getCalls, ACCOUNTS } = require('../helpers');

test.describe('FT-AUTH: Account creation and sign-in', () => {
  test('FT-01 sign-in page shows the user form by default', async ({ page }) => {
    await setupPage(page);
    await page.goto('/sign-in.html');
    await expect(page.locator('#userForm')).toBeVisible();
    await expect(page.locator('#adminForm')).toBeHidden();
    await expect(page.locator('#mainTitle')).toHaveText('Welcome to Smart RailWay!');
  });

  test('FT-02 toggle switches between user and admin login', async ({ page }) => {
    await setupPage(page);
    await page.goto('/sign-in.html');
    await page.click('#toggleSwitch');
    await expect(page.locator('#adminForm')).toBeVisible();
    await expect(page.locator('#userForm')).toBeHidden();
    await expect(page.locator('#mainTitle')).toHaveText('Welcome Admin!');
    await page.click('#toggleSwitch');
    await expect(page.locator('#userForm')).toBeVisible();
  });

  test('FT-03 rider logs in with valid credentials and reaches the user page', async ({ page }) => {
    await setupPage(page);
    await page.goto('/sign-in.html');
    await page.fill('#user-id', ACCOUNTS.user.email);
    await page.fill('#user-pass', ACCOUNTS.user.password);
    await page.click('#userForm button[type=submit]');
    await expect(page).toHaveURL(/userPage\.html$/);
  });

  test('FT-04 wrong password is rejected and the rider stays on sign-in', async ({ page }) => {
    const { alerts } = await setupPage(page);
    await page.goto('/sign-in.html');
    await page.fill('#user-id', ACCOUNTS.user.email);
    await page.fill('#user-pass', 'wrong-password');
    await page.click('#userForm button[type=submit]');
    await expect.poll(() => alerts.length).toBe(1);
    await expect(page).toHaveURL(/sign-in\.html$/);
  });

  test('FT-05 admin logs in and reaches the admin dashboard', async ({ page }) => {
    await setupPage(page);
    await page.goto('/sign-in.html');
    await page.click('#toggleSwitch');
    await page.fill('#admin-id', ACCOUNTS.admin.email);
    await page.fill('#admin-pass', ACCOUNTS.admin.password);
    await page.click('#adminForm button[type=submit]');
    await expect(page).toHaveURL(/adminPage\.html$/);
  });

  test('FT-06 a rider account cannot log in through the admin form', async ({ page }) => {
    const { alerts } = await setupPage(page);
    await page.goto('/sign-in.html');
    await page.click('#toggleSwitch');
    await page.fill('#admin-id', ACCOUNTS.user.email);
    await page.fill('#admin-pass', ACCOUNTS.user.password);
    await page.click('#adminForm button[type=submit]');
    await expect.poll(() => alerts.length).toBe(1);
    expect(alerts[0]).toContain('Authorization');
    await expect(page).toHaveURL(/sign-in\.html$/);
    const calls = await getCalls(page);
    expect(calls.some((c) => c.auth === 'signOut')).toBeTruthy();
  });

  test('FT-07 new rider signs up and their details are saved', async ({ page }) => {
    await setupPage(page);
    await page.goto('/sign-up.html');
    await page.fill('#reg-name', 'New Rider');
    await page.fill('#reg-national-id', '1122334455');
    await page.fill('#reg-phone', '0551234567');
    await page.fill('#reg-dob', '2001-05-20');
    await page.fill('#reg-email', 'new.rider@test.com');
    await page.fill('#reg-pass', 'NewRider@1');
    await page.click('#signUpForm button[type=submit]');
    await page.waitForURL(/sign-in\.html$/);

    const calls = await getCalls(page);
    const signUp = calls.find((c) => c.auth === 'signUp');
    expect(signUp.email).toBe('new.rider@test.com');
    expect(signUp.metadata.full_name).toBe('New Rider');
    const profile = calls.find((c) => c.table === 'user' && c.op === 'update');
    expect(profile.payload).toEqual({ national_id: '1122334455', phone: '0551234567', bDate: '2001-05-20' });
  });

  test('FT-08 sign-up with an email that is already registered is refused', async ({ page }) => {
    const { alerts } = await setupPage(page);
    await page.goto('/sign-up.html');
    await page.fill('#reg-name', 'Copy Rider');
    await page.fill('#reg-national-id', '1000000001');
    await page.fill('#reg-phone', '0550000001');
    await page.fill('#reg-dob', '1999-01-01');
    await page.fill('#reg-email', ACCOUNTS.user.email);
    await page.fill('#reg-pass', 'Another@1');
    await page.click('#signUpForm button[type=submit]');
    await expect.poll(() => alerts.length).toBe(1);
    await expect(page).toHaveURL(/sign-up\.html$/);
  });

  test('FT-09 sign-up form will not submit with empty required fields', async ({ page }) => {
    await setupPage(page);
    await page.goto('/sign-up.html');
    await page.click('#signUpForm button[type=submit]');
    await expect(page).toHaveURL(/sign-up\.html$/);
    const calls = await getCalls(page);
    expect(calls.some((c) => c.auth === 'signUp')).toBeFalsy();
  });
});
