/*
 * Test double for the Supabase JS client.
 *
 * During tests the request for supabase-js on the CDN is intercepted and this
 * file is served in its place, so the pages run against an in-memory database
 * instead of the real project. Every test sets its own data through
 * window.__MOCK_CONFIG__ (see tests/helpers.js), and every call the page makes
 * is recorded in window.__SUPABASE_CALLS__ so tests can assert on it.
 */
(function () {
  const config = window.__MOCK_CONFIG__ || {};
  const tables = JSON.parse(JSON.stringify(config.tables || {}));
  const accounts = config.accounts || [];
  let session = config.sessionUser || null;
  // Calls are kept in sessionStorage so they survive a page redirect.
  const CALLS_KEY = '__supabase_calls__';
  const calls = (window.__SUPABASE_CALLS__ = JSON.parse(sessionStorage.getItem(CALLS_KEY) || '[]'));

  function record(entry) {
    calls.push(entry);
    try { sessionStorage.setItem(CALLS_KEY, JSON.stringify(calls)); } catch (e) { /* ignore */ }
  }

  function respond(value) {
    const delay = config.latencyMs || 0;
    return new Promise((resolve) => setTimeout(() => resolve(value), delay));
  }

  class QueryBuilder {
    constructor(table) {
      this.table = table;
      this.op = 'select';
      this.filters = [];
      this.payload = null;
      this.options = {};
      this.mode = 'many';
      this.returnRows = false;
      this.sort = null;
    }

    select(columns, options) {
      if (this.op === 'select') this.options = options || {};
      else this.returnRows = true;
      return this;
    }
    insert(rows) { this.op = 'insert'; this.payload = rows; return this; }
    update(values) { this.op = 'update'; this.payload = values; return this; }
    delete() { this.op = 'delete'; return this; }
    eq(col, val) { this.filters.push({ type: 'eq', col, val }); return this; }
    gt(col, val) { this.filters.push({ type: 'gt', col, val }); return this; }
    order(col, opts) { this.sort = { col, asc: !opts || opts.ascending !== false }; return this; }
    single() { this.mode = 'single'; return this; }
    maybeSingle() { this.mode = 'maybeSingle'; return this; }

    matches(row) {
      return this.filters.every((f) => {
        if (f.type === 'eq') return String(row[f.col]) === String(f.val);
        if (f.type === 'gt') return row[f.col] > f.val;
        return true;
      });
    }

    run() {
      record({ table: this.table, op: this.op, filters: this.filters, payload: this.payload });

      const forcedError = (config.errors || {})[`${this.table}.${this.op}`];
      if (forcedError) return { data: null, error: { message: forcedError }, count: null };

      if (!tables[this.table]) tables[this.table] = [];
      const rows = tables[this.table];
      let result = [];

      if (this.op === 'select') {
        result = rows.filter((r) => this.matches(r));
        if (this.sort) {
          const { col, asc } = this.sort;
          result.sort((a, b) => (a[col] > b[col] ? 1 : -1) * (asc ? 1 : -1));
        }
        if (this.options.head) return { data: null, error: null, count: result.length };
      } else if (this.op === 'insert') {
        const list = Array.isArray(this.payload) ? this.payload : [this.payload];
        result = list.map((r, i) => ({ id: `new-${Date.now()}-${i}`, ...r }));
        rows.push(...result);
      } else if (this.op === 'update') {
        result = rows.filter((r) => this.matches(r));
        result.forEach((r) => Object.assign(r, this.payload));
      } else if (this.op === 'delete') {
        result = rows.filter((r) => this.matches(r));
        tables[this.table] = rows.filter((r) => !this.matches(r));
      }

      if (this.mode === 'single') {
        if (result.length !== 1) return { data: null, error: { message: 'Row not found' } };
        return { data: result[0], error: null };
      }
      if (this.mode === 'maybeSingle') return { data: result[0] || null, error: null };
      return { data: result, error: null, count: result.length };
    }

    then(resolve, reject) {
      return respond(this.run()).then(resolve, reject);
    }
    catch(handler) {
      return this.then(undefined, handler);
    }
  }

  const auth = {
    async signInWithPassword({ email, password }) {
      record({ auth: 'signInWithPassword', email });
      const account = accounts.find((a) => a.email === email && a.password === password);
      if (!account) return respond({ data: { user: null }, error: { message: 'Invalid login credentials' } });
      session = { id: account.id, email: account.email };
      return respond({ data: { user: session }, error: null });
    },
    async signUp({ email, password, options }) {
      record({ auth: 'signUp', email, metadata: options && options.data });
      if (config.signUpError) return respond({ data: null, error: { message: config.signUpError } });
      if (accounts.some((a) => a.email === email)) return respond({ data: { user: null }, error: null });
      const user = { id: `user-${Date.now()}`, email };
      accounts.push({ ...user, password });
      if (!tables.user) tables.user = [];
      tables.user.push({ id: user.id, name: options && options.data && options.data.full_name });
      return respond({ data: { user }, error: null });
    },
    async getUser() {
      record({ auth: 'getUser' });
      if (!session) return respond({ data: { user: null }, error: { message: 'No session' } });
      return respond({ data: { user: session }, error: null });
    },
    async signOut() {
      record({ auth: 'signOut' });
      session = null;
      return respond({ error: null });
    },
  };

  window.__MOCK_DB__ = tables;
  window.supabase = {
    createClient() {
      return { auth, from: (table) => new QueryBuilder(table) };
    },
  };
})();
