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
const askOn = (question, date = '2026-12-12') => answerQuestion(userId, question, 'en', date);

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

test('Ask understands a spoken day, month and explicit date', () => {
  const { parsePeriod } = require('../server/ask');
  const base = '2026-12-12';

  const spokenDay = parsePeriod('5 December ki bikri kitni hai?', base, 'en');
  assert.equal(spokenDay.from, '2026-12-05');
  assert.equal(spokenDay.to, '2026-12-05');

  const monthFirst = parsePeriod('December 5 sales', base, 'en');
  assert.equal(monthFirst.from, '2026-12-05');

  const numeric = parsePeriod('12/11/2026 ka hisab', base, 'en');
  assert.equal(numeric.from, '2026-11-12');

  const hindiDate = parsePeriod('5 tareekh ki bikri', base, 'hi');
  assert.equal(hindiDate.from, '2026-12-05');

  const parso = parsePeriod('parso ki bikri', base, 'en');
  assert.equal(parso.from, '2026-12-10');

  const lastWeek = parsePeriod('last week sales', base, 'en');
  assert.equal(lastWeek.from, '2026-11-29');
  assert.equal(lastWeek.to, '2026-12-05');

  const lastMonth = parsePeriod('last month expenses', base, 'en');
  assert.equal(lastMonth.from, '2026-11-01');
  assert.equal(lastMonth.to, '2026-11-30');

  const thisYear = parsePeriod('this year sales', base, 'en');
  assert.equal(thisYear.from, '2026-01-01');
  assert.equal(thisYear.to, base);
});

test('an explicit-date question answers with that day\'s saved sales', () => {
  const dateUser = db.createUser({ username: 'askdates', passwordHash: 'x', lang: 'en' }).id;
  db.insertEntries(
    dateUser,
    [{ kind: 'sale', amount: 1200, date: '2026-12-05' }],
    'dated sale'
  );
  const result = answerQuestion(dateUser, '5 December ki bikri kitni hai?', 'en', '2026-12-12');
  assert.equal(result.intent, 'sales');
  assert.match(result.answer, /1,200/);
  const txs = transactionsFor(dateUser, '5 December ki bikri kitni hai?', '2026-12-12', result.intent);
  assert.equal(txs.length, 1);
  assert.equal(txs[0].date, '2026-12-05');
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
