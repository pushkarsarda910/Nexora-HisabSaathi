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
