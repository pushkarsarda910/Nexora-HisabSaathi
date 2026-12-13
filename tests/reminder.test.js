'use strict';

const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let i18n;

before(async () => {
  i18n = await import(pathToFileURL(path.join(__dirname, '..', 'public', 'js', 'i18n.js')).href);
});

test('the Hindi reminder matches the polite everyday example', () => {
  assert.equal(
    i18n.reminderMessage('hi', 'रमेश', 1500),
    'नमस्ते रमेश जी, आपका ₹1,500 उधार बाकी है। जब सुविधा हो तब दे दीजिए। धन्यवाद।'
  );
});

test('the Marathi reminder is short and natural', () => {
  assert.equal(
    i18n.reminderMessage('mr', 'रमेश', 1500),
    'नमस्कार रमेश जी, तुमचा ₹1,500 उधार बाकी आहे. सोयीनुसार द्या. धन्यवाद.'
  );
});

test('the English reminder is short and polite', () => {
  assert.equal(
    i18n.reminderMessage('en', 'Ramesh', 1500),
    'Namaste Ramesh ji, your ₹1,500 udhaar is still pending. Please pay when convenient. Thank you.'
  );
});

test('amounts use Indian grouping and whole rupees stay clean', () => {
  const expected = [
    [500, '₹500'],
    [1500, '₹1,500'],
    [150000, '₹1,50,000'],
    [1234567.89, '₹12,34,567.89'],
    [99.5, '₹99.5'],
  ];
  for (const [amount, money] of expected) {
    for (const lang of ['en', 'hi', 'mr']) {
      const message = i18n.reminderMessage(lang, 'Ramesh', amount);
      assert.ok(message.includes(money), `${lang} ${amount} should contain ${money}: ${message}`);
    }
  }
});

test('special characters in a name are kept as plain text', () => {
  const message = i18n.reminderMessage('en', "O'Brien & Sons <Shop>", 1500);
  assert.ok(message.includes("O'Brien & Sons <Shop>"), message);
  assert.ok(!message.includes('&amp;'), 'the message is not HTML-escaped');
  assert.ok(!message.includes('&#39;'), 'the message is not HTML-escaped');
  assert.ok(message.includes('₹1,500'), message);
});

test('a long name is not cut off', () => {
  const longName = 'Shri Ram Prasad Vishwakarma Kirana Store And General Merchant';
  for (const lang of ['en', 'hi', 'mr']) {
    const message = i18n.reminderMessage(lang, longName, 2500);
    assert.ok(message.includes(longName), `${lang} should keep the full name: ${message}`);
    assert.ok(message.includes('₹2,500'), `${lang} should keep the amount: ${message}`);
  }
});

test('extra whitespace in a name is collapsed', () => {
  assert.ok(
    i18n.reminderMessage('en', '  Ramesh   Kumar  ', 700).includes('Namaste Ramesh Kumar ji,')
  );
});

test('an unknown language falls back to English', () => {
  assert.equal(
    i18n.reminderMessage('ta', 'Ramesh', 100),
    'Namaste Ramesh ji, your ₹100 udhaar is still pending. Please pay when convenient. Thank you.'
  );
});

test('the message mentions only this customer and this amount', () => {
  const message = i18n.reminderMessage('hi', 'रमेश', 1500);
  assert.ok(!message.includes('सुरेश'), 'no other customer appears');
  assert.ok(!message.includes('कुल'), 'no shop-wide total appears');
  assert.equal((message.match(/₹/g) || []).length, 1, 'exactly one amount appears');
});

test('the reminder labels exist in all three languages', () => {
  for (const lang of ['en', 'hi', 'mr']) {
    for (const key of ['sendReminder', 'copyMessage', 'messageCopied', 'copyFailed']) {
      assert.ok(i18n.t(lang, key).length > 0, `${lang} ${key}`);
    }
  }
});
