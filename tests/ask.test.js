'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const dbPath = path.join(os.tmpdir(), `hisab-ask-${process.pid}.db`);
for (const file of [dbPath, `${dbPath}-wal`, `${dbPath}-shm`]) {
  try {
    fs.unlinkSync(file);
  } catch {
    // ignore
  }
}
process.env.DB_PATH = dbPath;

const db = require('../server/db');
const { answerQuestion, transactionsFor } = require('../server/ask');

const userId = db.createUser({ username: 'asktester', passwordHash: 'x', lang: 'en' }).id;
db.insertEntries(
  userId,
  [
    { kind: 'credit', amount: 5000, partyName: 'Ramesh', date: '2026-11-30' },
    { kind: 'payment', amount: 2000, partyName: 'Ramesh', date: '2026-11-30' },
    { kind: 'credit', amount: 3000, partyName: 'Suresh', date: '2026-11-30' },
  ],
  'test entries'
);

const ask = (question) => answerQuestion(userId, question, 'en', '2026-11-30');

test('outstanding answer names the customers and amounts', () => {
  const result = ask('Whose credits are owed on me?');
  assert.match(result.answer, /Ramesh: ₹3,000/);
  assert.match(result.answer, /Suresh: ₹3,000/);
});

test('answers carry the transactions used to compute them', () => {
  const result = answerQuestion(userId, 'Aaj ki bikri kitni hai?', 'en', '2026-11-30');
  const txs = transactionsFor(userId, 'Aaj ki bikri kitni hai?', '2026-11-30', result.intent);
  assert.equal(txs.length, 0, 'no sales were saved for this test user');
  const spend = answerQuestion(userId, 'Kitna kharch hua?', 'en', '2026-11-30');
  assert.ok(Array.isArray(transactionsFor(userId, 'Kitna kharch hua?', '2026-11-30', spend.intent)));
});

test('a part payment reports the remaining balance for that customer', () => {
  const result = ask('Ramesh gave me 2000, how much remaining?');
  assert.match(result.answer, /Ramesh: ₹3,000 remaining/i);
});

test('a spoken payment is classified as payment received, not sales', () => {
  const parser = require('../server/parser');
  const entries = parser.parseEntries('this man gives me 2000', {
    localDate: '2026-11-30',
    lang: 'en',
  }).entries;
  assert.equal(entries[0].kind, 'payment');
  assert.equal(entries[0].amount, 2000);
});
