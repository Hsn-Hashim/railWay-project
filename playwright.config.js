// Test runner configuration (Playwright)
const { defineConfig, devices } = require('@playwright/test');

// Set BROWSERS=chromium to run on one browser only (useful on a laptop).
const only = process.env.BROWSERS;

// "chrome" uses the Chrome already installed on the computer instead of a downloaded browser.
const localProjects = [{ name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' } }];

const allProjects = [
  { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  { name: 'mobile-android', use: { ...devices['Pixel 7'] } },
  { name: 'mobile-ios', use: { ...devices['iPhone 14'] } },
];

module.exports = defineConfig({
  testDir: './tests',
  timeout: 30000,
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'test-results/html', open: 'never' }],
    ['junit', { outputFile: 'test-results/junit.xml' }],
    ['json', { outputFile: 'test-results/results.json' }],
  ],
  use: {
    baseURL: 'http://localhost:8080',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  outputDir: 'test-results/artifacts',
  projects: only
    ? [...allProjects, ...localProjects].filter((p) => only.split(',').includes(p.name))
    : allProjects,
  webServer: {
    command: 'npx http-server . -p 8080 -c-1 --silent',
    url: 'http://localhost:8080/index.html',
    reuseExistingServer: !process.env.CI,
  },
});
