const path = require('path');

const MOCK_FILE = path.join(__dirname, 'mocks', 'supabase-mock.js');

// Minimal stand-in for QRCode.js so the ticket popup can be tested offline.
const QR_STUB = `
  window.QRCode = function (el, opts) {
    this.el = el;
    this.makeCode = (text) => { el.setAttribute('data-qr', text); el.textContent = 'QR:' + text; };
    this.clear = () => { el.textContent = ''; };
    this.makeCode(opts.text);
  };
`;

const ACCOUNTS = {
  user: { id: 'u-1', email: 'rider@test.com', password: 'Rider@123' },
  admin: { id: 'a-1', email: 'admin@test.com', password: 'Admin@123' },
};

function future(hours) {
  return new Date(Date.now() + hours * 3600 * 1000).toISOString();
}
function past(hours) {
  return new Date(Date.now() - hours * 3600 * 1000).toISOString();
}

function baseTables() {
  return {
    user: [{ id: 'u-1', name: 'Test Rider', national_id: '1100000000', phone: '0500000000', bDate: '2000-01-01' }],
    admin: [{ id: 'a-1' }],
    trains: [
      { id: 1, name: 'Haramain 1', seats: 100, stats: true },
      { id: 2, name: 'North 7', seats: 80, stats: false },
    ],
    trips: [
      { id: 't-1', depart: 'Riyadh', arrive: 'Dammam', departure_time: future(24), arrival_time: future(28), price: 150, seats: 20, train_id: 1 },
      { id: 't-2', depart: 'Jeddah', arrive: 'Makkah', departure_time: future(48), arrival_time: future(49), price: 60, seats: 0, train_id: 1 },
      { id: 't-3', depart: 'Riyadh', arrive: 'Jeddah', departure_time: future(72), arrival_time: future(80), price: 250, seats: 5, train_id: 2 },
    ],
    tickets: [
      { id: 'k-1', user_id: 'u-1', trip_id: 't-1', depart: 'Riyadh', arrive: 'Dammam', departure_time: future(24) },
      { id: 'k-2', user_id: 'u-1', trip_id: 't-3', depart: 'Riyadh', arrive: 'Jeddah', departure_time: past(240) },
    ],
  };
}

/**
 * Prepares a page for a test: serves the Supabase test double instead of the
 * real client, applies the test's data, and records every alert() message.
 */
async function setupPage(page, config = {}) {
  const fullConfig = {
    accounts: [ACCOUNTS.user, ACCOUNTS.admin],
    tables: baseTables(),
    ...config,
  };

  await page.addInitScript((cfg) => {
    window.__MOCK_CONFIG__ = cfg;
  }, fullConfig);

  await page.route('**/npm/@supabase/supabase-js@2**', (route) =>
    route.fulfill({ path: MOCK_FILE, contentType: 'application/javascript' })
  );
  await page.route('**/qrcode.min.js', (route) =>
    route.fulfill({ body: QR_STUB, contentType: 'application/javascript' })
  );

  const alerts = [];
  page.on('dialog', async (dialog) => {
    alerts.push(dialog.message());
    await dialog.accept();
  });
  return { alerts };
}

async function getCalls(page) {
  return page.evaluate(() => window.__SUPABASE_CALLS__ || []);
}

module.exports = { setupPage, getCalls, ACCOUNTS, baseTables, future, past };
