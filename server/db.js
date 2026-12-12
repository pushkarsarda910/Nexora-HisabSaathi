'use strict';

const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');
const { normalizeName } = require('./names');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'hisab.db');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    lang          TEXT NOT NULL DEFAULT 'en',
    created_at    TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

  CREATE TABLE IF NOT EXISTS save_requests (
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    request_key TEXT NOT NULL,
    saved_json  TEXT NOT NULL,
    created_at  TEXT NOT NULL,
    PRIMARY KEY (user_id, request_key)
  );

  CREATE TABLE IF NOT EXISTS customers (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name       TEXT NOT NULL,
    name_norm  TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE (user_id, name_norm)
  );

  CREATE TABLE IF NOT EXISTS entries (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
    kind        TEXT NOT NULL CHECK (kind IN ('sale', 'payment', 'credit', 'expense')),
    amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
    bill_count  INTEGER,
    category    TEXT,
    occurred_on TEXT NOT NULL,
    note        TEXT,
    raw_text    TEXT,
    is_demo     INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_entries_user_date ON entries(user_id, occurred_on);
  CREATE INDEX IF NOT EXISTS idx_entries_user_customer ON entries(user_id, customer_id);

  CREATE TABLE IF NOT EXISTS day_closes (
    user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    closed_on    TEXT NOT NULL,
    summary_json TEXT NOT NULL,
    created_at   TEXT NOT NULL,
    PRIMARY KEY (user_id, closed_on)
  );
`);

if (!db.prepare('PRAGMA table_info(entries)').all().some((c) => c.name === 'is_demo')) {
  db.exec('ALTER TABLE entries ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0');
}

// One-time cleanup: names written in different scripts used to create
// duplicate customers. Merge them into the earliest row on startup.
function mergeDuplicateCustomers() {
  const rows = db.prepare('SELECT id, name FROM customers ORDER BY id').all();
  const groups = new Map();
  for (const row of rows) {
    const key = normalizeName(row.name);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row.id);
  }
  const moveEntries = db.prepare('UPDATE entries SET customer_id = ? WHERE customer_id = ?');
  const removeCustomer = db.prepare('DELETE FROM customers WHERE id = ?');
  db.transaction(() => {
    for (const ids of groups.values()) {
      if (ids.length < 2) continue;
      const keep = ids[0];
      for (const id of ids.slice(1)) {
        moveEntries.run(keep, id);
        removeCustomer.run(id);
      }
    }
  })();
}

mergeDuplicateCustomers();

const nowIso = () => new Date().toISOString();

function toRupees(paise) {
  return Math.round(Number(paise || 0)) / 100;
}

function toPaise(rupees) {
  return Math.round(Number(rupees) * 100);
}

const queries = {
  userByUsername: db.prepare('SELECT * FROM users WHERE username = ? COLLATE NOCASE'),
  userById: db.prepare('SELECT id, username, lang, created_at FROM users WHERE id = ?'),
  insertUser: db.prepare(
    'INSERT INTO users (username, password_hash, lang, created_at) VALUES (?, ?, ?, ?)'
  ),
  updateLang: db.prepare('UPDATE users SET lang = ? WHERE id = ?'),

  insertSession: db.prepare(
    'INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)'
  ),
  sessionByHash: db.prepare(`
    SELECT s.token_hash, s.expires_at, u.id, u.username, u.lang
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?
  `),
  deleteSession: db.prepare('DELETE FROM sessions WHERE token_hash = ?'),
  deleteExpiredSessions: db.prepare('DELETE FROM sessions WHERE expires_at <= ?'),

  dayCloseByDate: db.prepare(
    'SELECT summary_json, created_at FROM day_closes WHERE user_id = ? AND closed_on = ?'
  ),
  upsertDayClose: db.prepare(`
    INSERT INTO day_closes (user_id, closed_on, summary_json, created_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(user_id, closed_on)
    DO UPDATE SET summary_json = excluded.summary_json, created_at = excluded.created_at
  `),

  customers: db.prepare('SELECT id, name FROM customers WHERE user_id = ? ORDER BY name'),
  customerById: db.prepare('SELECT * FROM customers WHERE id = ? AND user_id = ?'),
  customerByNorm: db.prepare(
    'SELECT * FROM customers WHERE user_id = ? AND name_norm = ?'
  ),
  insertCustomer: db.prepare(
    'INSERT INTO customers (user_id, name, name_norm, created_at) VALUES (?, ?, ?, ?)'
  ),

  insertEntry: db.prepare(`
    INSERT INTO entries
      (user_id, customer_id, kind, amount_paise, bill_count, category, occurred_on, note, raw_text, is_demo, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `),
  entryById: db.prepare(`
    SELECT e.*, c.name AS customer_name
    FROM entries e LEFT JOIN customers c ON c.id = e.customer_id
    WHERE e.id = ? AND e.user_id = ?
  `),
  updateEntry: db.prepare(`
    UPDATE entries
    SET amount_paise = ?, category = ?, occurred_on = ?, note = ?, customer_id = ?
    WHERE id = ? AND user_id = ?
  `),
  deleteEntry: db.prepare('DELETE FROM entries WHERE id = ? AND user_id = ?'),

  sumKind: db.prepare(`
    SELECT COALESCE(SUM(amount_paise), 0) AS paise, COALESCE(SUM(bill_count), 0) AS bills
    FROM entries WHERE user_id = ? AND kind = ? AND occurred_on BETWEEN ? AND ?
  `),
  sumKindOn: db.prepare(`
    SELECT COALESCE(SUM(amount_paise), 0) AS paise, COALESCE(SUM(bill_count), 0) AS bills
    FROM entries WHERE user_id = ? AND kind = ? AND occurred_on = ?
  `),
  countKindOn: db.prepare(
    'SELECT COUNT(*) AS n FROM entries WHERE user_id = ? AND kind = ? AND occurred_on = ?'
  ),
  entriesOn: db.prepare(`
    SELECT e.*, c.name AS customer_name
    FROM entries e LEFT JOIN customers c ON c.id = e.customer_id
    WHERE e.user_id = ? AND e.occurred_on = ?
    ORDER BY e.id DESC
  `),
  recent: db.prepare(`
    SELECT e.*, c.name AS customer_name
    FROM entries e LEFT JOIN customers c ON c.id = e.customer_id
    WHERE e.user_id = ?
    ORDER BY e.occurred_on DESC, e.id DESC
    LIMIT ?
  `),
  entriesRange: db.prepare(`
    SELECT e.*, c.name AS customer_name
    FROM entries e LEFT JOIN customers c ON c.id = e.customer_id
    WHERE e.user_id = ? AND e.occurred_on BETWEEN ? AND ?
    ORDER BY e.occurred_on DESC, e.id DESC
  `),
  entriesForCustomer: db.prepare(`
    SELECT e.*, c.name AS customer_name
    FROM entries e LEFT JOIN customers c ON c.id = e.customer_id
    WHERE e.user_id = ? AND e.customer_id = ?
    ORDER BY e.occurred_on DESC, e.id DESC
    LIMIT 100
  `),
  expenseByCategory: db.prepare(`
    SELECT COALESCE(category, 'other') AS category, COALESCE(SUM(amount_paise), 0) AS paise
    FROM entries
    WHERE user_id = ? AND kind = 'expense' AND occurred_on BETWEEN ? AND ?
    GROUP BY COALESCE(category, 'other')
    ORDER BY paise DESC
  `),
  dailySeries: db.prepare(`
    SELECT occurred_on AS date,
      COALESCE(SUM(CASE WHEN kind = 'sale' THEN amount_paise ELSE 0 END), 0) AS sales,
      COALESCE(SUM(CASE WHEN kind = 'expense' THEN amount_paise ELSE 0 END), 0) AS expenses,
      COALESCE(SUM(CASE WHEN kind = 'payment' THEN amount_paise ELSE 0 END), 0) AS payments,
      COALESCE(SUM(CASE WHEN kind = 'credit' THEN amount_paise ELSE 0 END), 0) AS credit
    FROM entries
    WHERE user_id = ? AND occurred_on BETWEEN ? AND ?
    GROUP BY occurred_on
    ORDER BY occurred_on ASC
  `),
  customerBalances: db.prepare(`
    SELECT c.id, c.name,
      COALESCE(SUM(CASE WHEN e.kind = 'credit' THEN e.amount_paise ELSE 0 END), 0) AS credit_paise,
      COALESCE(SUM(CASE WHEN e.kind = 'payment' THEN e.amount_paise ELSE 0 END), 0) AS paid_paise,
      MAX(e.occurred_on) AS last_on,
      COUNT(e.id) AS entry_count
    FROM customers c
    LEFT JOIN entries e ON e.customer_id = c.id AND e.user_id = c.user_id
    WHERE c.user_id = ?
    GROUP BY c.id
    ORDER BY (credit_paise - paid_paise) DESC, c.name ASC
  `),
  customerBalance: db.prepare(`
    SELECT c.id, c.name,
      COALESCE(SUM(CASE WHEN e.kind = 'credit' THEN e.amount_paise ELSE 0 END), 0) AS credit_paise,
      COALESCE(SUM(CASE WHEN e.kind = 'payment' THEN e.amount_paise ELSE 0 END), 0) AS paid_paise,
      MAX(e.occurred_on) AS last_on,
      COUNT(e.id) AS entry_count
    FROM customers c
    LEFT JOIN entries e ON e.customer_id = c.id AND e.user_id = c.user_id
    WHERE c.user_id = ? AND c.id = ?
    GROUP BY c.id
  `),
  allCustomersForMatching: db.prepare(
    'SELECT id, name FROM customers WHERE user_id = ? ORDER BY name'
  ),
};

function findUserByUsername(username) {
  return queries.userByUsername.get(username);
}

function createUser({ username, passwordHash, lang }) {
  const info = queries.insertUser.run(username, passwordHash, lang, nowIso());
  return queries.userById.get(info.lastInsertRowid);
}

function getUserById(id) {
  return queries.userById.get(id);
}

function updateUserLang(id, lang) {
  queries.updateLang.run(lang, id);
}

function createSession({ tokenHash, userId, expiresAt }) {
  queries.insertSession.run(tokenHash, userId, nowIso(), expiresAt);
}

function getSession(tokenHash) {
  return queries.sessionByHash.get(tokenHash, nowIso());
}

function deleteSession(tokenHash) {
  queries.deleteSession.run(tokenHash);
}

function cleanupSessions() {
  queries.deleteExpiredSessions.run(nowIso());
  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  pruneSaveRequests.run(cutoff);
}

function getCustomers(userId) {
  return queries.allCustomersForMatching.all(userId);
}

function upsertCustomer(userId, name) {
  const clean = String(name || '').trim().replace(/\s+/g, ' ');
  const norm = normalizeName(clean);
  if (!norm) return null;
  const existing = queries.customerByNorm.get(userId, norm);
  if (existing) return existing;
  const info = queries.insertCustomer.run(userId, clean, norm, nowIso());
  return queries.customerById.get(info.lastInsertRowid, userId);
}

function getCustomer(userId, id) {
  return queries.customerById.get(id, userId);
}

function customerBalances(userId) {
  return queries.customerBalances.all(userId).map((row) => {
    const credit = toRupees(row.credit_paise);
    const paid = toRupees(row.paid_paise);
    return {
      id: row.id,
      name: row.name,
      credit,
      paid,
      outstanding: Math.max(0, Math.round((credit - paid) * 100) / 100),
      net: Math.round((credit - paid) * 100) / 100,
      lastOn: row.last_on,
      entryCount: row.entry_count,
    };
  });
}

function customerLedger(userId) {
  return queries.customerBalances.all(userId).map((row) => ({
    id: row.id,
    name: row.name,
    credit: toRupees(row.credit_paise),
    paid: toRupees(row.paid_paise),
    outstanding: Math.max(0, Math.round((row.credit_paise - row.paid_paise)) / 100),
    lastOn: row.last_on,
    entries: queries.entriesForCustomer.all(userId, row.id).map(serializeEntry),
  }));
}

function totalOutstanding(userId) {
  return customerBalances(userId).reduce((sum, c) => sum + Math.max(0, c.outstanding), 0);
}

function insertEntries(userId, entries, rawText) {
  const run = db.transaction((rows) => {
    const saved = [];
    for (const entry of rows) {
      let customerId = null;
      if ((entry.kind === 'credit' || entry.kind === 'payment') && entry.partyName) {
        const customer = upsertCustomer(userId, entry.partyName);
        customerId = customer ? customer.id : null;
      }
      const info = queries.insertEntry.run(
        userId,
        customerId,
        entry.kind,
        toPaise(entry.amount),
        entry.kind === 'sale' && entry.billCount ? entry.billCount : null,
        entry.kind === 'expense' ? entry.category || 'other' : null,
        entry.date,
        entry.note || null,
        rawText ? String(rawText).slice(0, 2000) : null,
        entry.isDemo ? 1 : 0,
        nowIso()
      );
      saved.push({
        id: Number(info.lastInsertRowid),
        ...entry,
        customerId,
        isDemo: Boolean(entry.isDemo),
      });
    }
    return saved;
  });
  return run(entries);
}

const findSaveRequest = db.prepare(
  'SELECT saved_json FROM save_requests WHERE user_id = ? AND request_key = ?'
);
const storeSaveRequest = db.prepare(
  'INSERT INTO save_requests (user_id, request_key, saved_json, created_at) VALUES (?, ?, ?, ?)'
);
const pruneSaveRequests = db.prepare('DELETE FROM save_requests WHERE created_at < ?');

/**
 * Saves a batch at most once per request key. A double tap, a refresh after a
 * slow response, or a retry after a timeout reuses the same key, so the shop
 * never gets the same sale recorded twice.
 */
function insertEntriesOnce(userId, entries, rawText, requestKey) {
  const key = String(requestKey || '').slice(0, 120);
  if (!key) return { saved: insertEntries(userId, entries, rawText), duplicate: false };

  const run = db.transaction(() => {
    const existing = findSaveRequest.get(userId, key);
    if (existing) {
      try {
        return { saved: JSON.parse(existing.saved_json), duplicate: true };
      } catch {
        return { saved: [], duplicate: true };
      }
    }
    const saved = insertEntries(userId, entries, rawText);
    storeSaveRequest.run(userId, key, JSON.stringify(saved), nowIso());
    return { saved, duplicate: false };
  });
  return run();
}

function getEntry(userId, id) {
  const row = queries.entryById.get(id, userId);
  return row ? serializeEntry(row) : null;
}

function updateEntry(userId, id, fields) {
  const row = queries.entryById.get(id, userId);
  if (!row) return null;
  const kind = row.kind;
  let customerId = row.customer_id;
  if (kind === 'credit' || kind === 'payment') {
    const name = String(fields.partyName || '').trim();
    customerId = name ? upsertCustomer(userId, name)?.id || null : null;
  }
  queries.updateEntry.run(
    toPaise(fields.amount),
    kind === 'expense' ? fields.category || 'other' : null,
    fields.date,
    fields.note || null,
    customerId,
    id,
    userId
  );
  return getEntry(userId, id);
}

function deleteEntry(userId, id) {
  return queries.deleteEntry.run(id, userId).changes > 0;
}

function deleteEntries(userId, ids) {
  const remove = db.transaction((rows) => {
    let count = 0;
    for (const id of rows) count += queries.deleteEntry.run(id, userId).changes;
    return count;
  });
  return remove(ids);
}

function demoActive(userId) {
  return db.prepare('SELECT COUNT(*) AS n FROM entries WHERE user_id = ? AND is_demo = 1').get(userId).n > 0;
}

function deleteDemoEntries(userId) {
  return db.prepare('DELETE FROM entries WHERE user_id = ? AND is_demo = 1').run(userId).changes;
}

function sumKind(userId, kind, from, to) {
  const row = queries.sumKind.get(userId, kind, from, to);
  return { amount: toRupees(row.paise), bills: row.bills || 0 };
}

function sumKindOn(userId, kind, date) {
  const row = queries.sumKindOn.get(userId, kind, date);
  return { amount: toRupees(row.paise), bills: row.bills || 0 };
}

function homeSummary(userId, date) {
  const sales = sumKindOn(userId, 'sale', date);
  const expenses = sumKindOn(userId, 'expense', date);
  const payments = sumKindOn(userId, 'payment', date);
  const credit = sumKindOn(userId, 'credit', date);
  const balances = customerBalances(userId);
  return {
    date,
    sales: sales.amount,
    salesBills: sales.bills,
    salesCount: queries.countKindOn.get(userId, 'sale', date).n,
    expenses: expenses.amount,
    expensesCount: queries.countKindOn.get(userId, 'expense', date).n,
    payments: payments.amount,
    paymentsCount: queries.countKindOn.get(userId, 'payment', date).n,
    creditGiven: credit.amount,
    creditCount: queries.countKindOn.get(userId, 'credit', date).n,
    outstanding: totalOutstanding(userId),
    customersOwed: balances.filter((c) => c.outstanding > 0).length,
    demoActive: demoActive(userId),
    recent: queries.recent.all(userId, 6).map(serializeEntry),
  };
}

function dayCloseStatus(userId, date) {
  const row = queries.dayCloseByDate.get(userId, date);
  if (!row) return { closed: false, closedAt: null, summary: null };
  let summary = null;
  try {
    summary = JSON.parse(row.summary_json);
  } catch {
    summary = null;
  }
  return { closed: true, closedAt: row.created_at, summary };
}

function closeDay(userId, date) {
  const day = homeSummary(userId, date);
  const snapshot = {
    date: day.date,
    sales: day.sales,
    salesBills: day.salesBills,
    salesCount: day.salesCount,
    payments: day.payments,
    paymentsCount: day.paymentsCount,
    expenses: day.expenses,
    expensesCount: day.expensesCount,
    creditGiven: day.creditGiven,
    creditCount: day.creditCount,
    cashIn: Math.round((day.payments - day.expenses) * 100) / 100,
    outstanding: day.outstanding,
    customersOwed: day.customersOwed,
    entryCount:
      day.salesCount + day.paymentsCount + day.expensesCount + day.creditCount,
  };
  queries.upsertDayClose.run(userId, date, JSON.stringify(snapshot), nowIso());
  return dayCloseStatus(userId, date);
}

function serializeEntry(row) {
  return {
    id: row.id,
    kind: row.kind,
    amount: toRupees(row.amount_paise),
    billCount: row.bill_count || null,
    category: row.category,
    date: row.occurred_on,
    note: row.note,
    customerId: row.customer_id,
    customerName: row.customer_name || null,
    isDemo: Boolean(row.is_demo),
    createdAt: row.created_at,
  };
}

function customerDetail(userId, id) {
  const row = queries.customerBalance.get(userId, id);
  if (!row) return null;
  const credit = toRupees(row.credit_paise);
  const paid = toRupees(row.paid_paise);
  return {
    id: row.id,
    name: row.name,
    credit,
    paid,
    outstanding: Math.max(0, Math.round((credit - paid) * 100) / 100),
    net: Math.round((credit - paid) * 100) / 100,
    lastOn: row.last_on,
    entries: queries.entriesForCustomer.all(userId, id).map(serializeEntry),
  };
}

function report(userId, from, to) {
  const sales = sumKind(userId, 'sale', from, to);
  const payments = sumKind(userId, 'payment', from, to);
  const credit = sumKind(userId, 'credit', from, to);
  const expenses = sumKind(userId, 'expense', from, to);
  const balances = customerBalances(userId);
  return {
    from,
    to,
    sales: sales.amount,
    salesBills: sales.bills,
    payments: payments.amount,
    credit: credit.amount,
    expenses: expenses.amount,
    cashIn: Math.round((payments.amount - expenses.amount) * 100) / 100,
    outstanding: totalOutstanding(userId),
    customersOwed: balances.filter((c) => c.outstanding > 0).length,
    categories: queries.expenseByCategory.all(userId, from, to).map((r) => ({
      category: r.category,
      amount: toRupees(r.paise),
    })),
    daily: queries.dailySeries.all(userId, from, to).map((r) => ({
      date: r.date,
      sales: toRupees(r.sales),
      expenses: toRupees(r.expenses),
      payments: toRupees(r.payments),
      credit: toRupees(r.credit),
    })),
    customers: balances.slice(0, 8),
    entries: queries.entriesRange.all(userId, from, to).slice(0, 40).map(serializeEntry),
  };
}

module.exports = {
  db,
  DB_PATH,
  nowIso,
  normalizeName,
  toRupees,
  toPaise,
  findUserByUsername,
  createUser,
  getUserById,
  updateUserLang,
  createSession,
  getSession,
  deleteSession,
  cleanupSessions,
  getCustomers,
  upsertCustomer,
  getCustomer,
  customerBalances,
  customerLedger,
  totalOutstanding,
  insertEntries,
  insertEntriesOnce,
  getEntry,
  updateEntry,
  deleteEntry,
  deleteEntries,
  demoActive,
  deleteDemoEntries,
  sumKind,
  sumKindOn,
  homeSummary,
  closeDay,
  dayCloseStatus,
  customerDetail,
  report,
  serializeEntry,
};
