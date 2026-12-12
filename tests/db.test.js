'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const dbPath = path.join(os.tmpdir(), `hisab-db-${process.pid}.db`);
for (const file of [dbPath, `${dbPath}-wal`, `${dbPath}-shm`]) {
  try {
    fs.unlinkSync(file);
  } catch {
    // ignore
  }
}
process.env.DB_PATH = dbPath;

const db = require('../server/db');

test('customerLedger reports rupees and merges script variants', () => {
  const userId = db.createUser({ username: 'dbtest', passwordHash: 'x', lang: 'en' }).id;
  db.insertEntries(
    userId,
    [
      { kind: 'credit', amount: 5000, partyName: 'Ramesh', date: '2026-11-30' },
      { kind: 'payment', amount: 2000, partyName: 'रमेश', date: '2026-11-30' },
    ],
    'test'
  );
  const ledger = db.customerLedger(userId);
  assert.equal(ledger.length, 1, 'both scripts should be one customer');
  assert.equal(ledger[0].outstanding, 3000);
  assert.equal(ledger[0].entries.length, 2);

  const entry = ledger[0].entries.find((e) => e.kind === 'credit');
  const updated = db.updateEntry(userId, entry.id, {
    amount: 7000,
    date: '2026-11-29',
    partyName: 'Ramesh',
    category: null,
    note: 'corrected',
  });
  assert.equal(updated.amount, 7000);
  assert.equal(updated.note, 'corrected');
  assert.equal(db.customerLedger(userId)[0].outstanding, 5000);

  assert.equal(db.deleteEntry(userId, entry.id), true);
  assert.equal(db.customerLedger(userId)[0].outstanding, 0);

  db.insertEntries(
    userId,
    [{ kind: 'sale', amount: 100, date: '2026-11-30', isDemo: true }],
    'demo'
  );
  assert.equal(db.demoActive(userId), true);
  assert.equal(db.deleteDemoEntries(userId), 1);
  assert.equal(db.demoActive(userId), false);
});

test('closeDay stores a day snapshot and refreshes it when closed again', () => {
  const userId = db.createUser({ username: 'closeday', passwordHash: 'x', lang: 'en' }).id;
  const date = '2026-12-12';
  db.insertEntries(
    userId,
    [
      { kind: 'sale', amount: 500, billCount: 2, date },
      { kind: 'expense', amount: 200, category: 'electricity', date },
      { kind: 'payment', amount: 100, partyName: 'Ramesh', date },
      { kind: 'credit', amount: 300, partyName: 'Suresh', date },
    ],
    'day close test'
  );

  const before = db.dayCloseStatus(userId, date);
  assert.equal(before.closed, false);

  const closed = db.closeDay(userId, date);
  assert.equal(closed.closed, true);
  assert.ok(closed.closedAt);
  assert.equal(closed.summary.sales, 500);
  assert.equal(closed.summary.payments, 100);
  assert.equal(closed.summary.expenses, 200);
  assert.equal(closed.summary.creditGiven, 300);
  assert.equal(closed.summary.cashIn, -100);
  assert.equal(closed.summary.entryCount, 4);

  db.insertEntries(userId, [{ kind: 'sale', amount: 250, date }], 'late sale');
  const refreshed = db.closeDay(userId, date);
  assert.equal(refreshed.summary.sales, 750);
  assert.equal(refreshed.summary.entryCount, 5);
});

test('a retried save with the same request key is stored only once', () => {
  const userId = db.createUser({ username: 'dupsave', passwordHash: 'x', lang: 'en' }).id;
  const rows = [{ kind: 'sale', amount: 6000, date: '2026-12-12' }];

  const first = db.insertEntriesOnce(userId, rows, 'bikri 6000', 'request-a');
  const again = db.insertEntriesOnce(userId, rows, 'bikri 6000', 'request-a');
  const other = db.insertEntriesOnce(userId, rows, 'bikri 6000', 'request-b');

  assert.equal(first.duplicate, false);
  assert.equal(again.duplicate, true);
  assert.equal(again.saved[0].id, first.saved[0].id);
  assert.equal(other.duplicate, false);
  assert.equal(db.sumKind(userId, 'sale', '2026-12-12', '2026-12-12').amount, 12000);

  // A save without a key keeps working (older clients, demos).
  const plain = db.insertEntriesOnce(userId, rows, 'bikri 6000', '');
  assert.equal(plain.duplicate, false);
  assert.equal(db.sumKind(userId, 'sale', '2026-12-12', '2026-12-12').amount, 18000);
});
