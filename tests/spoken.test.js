'use strict';

const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let i18n;

before(async () => {
  // i18n.js is an ES module shared with the browser; Node detects it.
  i18n = await import(pathToFileURL(path.join(__dirname, '..', 'public', 'js', 'i18n.js')).href);
});

test('amounts become everyday English words', () => {
  const cases = [
    [0, 'zero'],
    [1, 'one'],
    [15, 'fifteen'],
    [40, 'forty'],
    [99, 'ninety-nine'],
    [100, 'one hundred'],
    [999, 'nine hundred ninety-nine'],
    [1000, 'one thousand'],
    [6000, 'six thousand'],
    [6500, 'six thousand five hundred'],
    [100000, 'one lakh'],
    [1500, 'one and a half thousand'],
    [2500, 'two and a half thousand'],
    [150000, 'one and a half lakh'],
    [250000, 'two and a half lakh'],
    [9999999, 'ninety-nine lakh ninety-nine thousand nine hundred ninety-nine'],
  ];
  for (const [amount, words] of cases) {
    assert.equal(i18n.amountInWords('en', amount), words, `en ${amount}`);
  }
});

test('amounts become everyday Hindi words', () => {
  const cases = [
    [0, 'शून्य'],
    [1, 'एक'],
    [6, 'छह'],
    [15, 'पंद्रह'],
    [99, 'निन्यानवे'],
    [100, 'एक सौ'],
    [150, 'डेढ़ सौ'],
    [250, 'ढाई सौ'],
    [999, 'नौ सौ निन्यानवे'],
    [1000, 'एक हज़ार'],
    [1500, 'डेढ़ हज़ार'],
    [2500, 'ढाई हज़ार'],
    [6000, 'छह हज़ार'],
    [6500, 'छह हज़ार पाँच सौ'],
    [100000, 'एक लाख'],
    [150000, 'डेढ़ लाख'],
    [250000, 'ढाई लाख'],
    [9999999, 'निन्यानवे लाख निन्यानवे हज़ार नौ सौ निन्यानवे'],
  ];
  for (const [amount, words] of cases) {
    assert.equal(i18n.amountInWords('hi', amount), words, `hi ${amount}`);
  }
});

test('amounts become everyday Marathi words', () => {
  const cases = [
    [0, 'शून्य'],
    [1, 'एक'],
    [6, 'सहा'],
    [15, 'पंधरा'],
    [99, 'नव्व्याण्णव'],
    [100, 'शंभर'],
    [150, 'दीडशे'],
    [250, 'अडीचशे'],
    [999, 'नऊशे नव्व्याण्णव'],
    [1000, 'एक हजार'],
    [1500, 'दीड हजार'],
    [2500, 'अडीच हजार'],
    [6000, 'सहा हजार'],
    [6500, 'सहा हजार पाचशे'],
    [100000, 'एक लाख'],
    [150000, 'दीड लाख'],
    [250000, 'अडीच लाख'],
    [9999999, 'नव्व्याण्णव लाख नव्व्याण्णव हजार नऊशे नव्व्याण्णव'],
  ];
  for (const [amount, words] of cases) {
    assert.equal(i18n.amountInWords('mr', amount), words, `mr ${amount}`);
  }
});

test('the word helper covers 0 to 99,99,999 without raw digits', () => {
  for (const lang of ['en', 'hi', 'mr']) {
    for (let n = 0; n <= 1200; n += 1) {
      const words = i18n.amountInWords(lang, n);
      assert.ok(words && words.length > 0, `${lang} ${n} is empty`);
      assert.ok(!/\d/.test(words), `${lang} ${n} still has a digit: ${words}`);
      assert.ok(!/undefined|NaN/.test(words), `${lang} ${n} is broken: ${words}`);
    }
    for (const n of [10000, 12345, 57000, 99999, 123456, 999999, 1000000, 9999999]) {
      const words = i18n.amountInWords(lang, n);
      assert.ok(words && !/\d/.test(words), `${lang} ${n}: ${words}`);
    }
    // Amounts are clamped instead of producing garbage.
    assert.equal(i18n.amountInWords(lang, -50), i18n.amountInWords(lang, 0));
    assert.equal(i18n.amountInWords(lang, 12345678), i18n.amountInWords(lang, 9999999));
  }
});

test('round amounts are spoken as words, not UI labels', () => {
  const entries = [
    { kind: 'sale', amount: 6000 },
    { kind: 'credit', amount: 2000, partyName: 'रमेश' },
    { kind: 'expense', amount: 1500, category: 'electricity' },
  ];

  assert.equal(
    i18n.spokenDraft('hi', entries),
    'छह हज़ार की बिक्री, रमेश को दो हज़ार उधार, बिजली डेढ़ हज़ार. सेव करूँ?'
  );

  assert.equal(
    i18n.spokenDraft('mr', [
      { kind: 'sale', amount: 6000 },
      { kind: 'credit', amount: 2000, partyName: 'रमेश' },
      { kind: 'expense', amount: 1500, category: 'electricity' },
    ]),
    'सहा हजारची विक्री, रमेशला दोन हजार उधार, वीज दीड हजार. जतन करू?'
  );

  assert.equal(
    i18n.spokenDraft('en', [
      { kind: 'sale', amount: 6000 },
      { kind: 'payment', amount: 1000, partyName: 'Ramesh' },
    ]),
    'six thousand sale, Ramesh se one thousand mile. Save?'
  );
});

test('payment and expense phrases stay short and natural', () => {
  assert.equal(
    i18n.spokenEntry('hi', { kind: 'payment', amount: 1000, partyName: 'रमेश' }),
    'रमेश से एक हज़ार मिले'
  );
  assert.equal(
    i18n.spokenEntry('mr', { kind: 'payment', amount: 1000, partyName: 'रमेश' }),
    'रमेशकडून एक हजार मिळाले'
  );
  assert.equal(
    i18n.spokenEntry('hi', { kind: 'expense', amount: 1500, category: 'electricity' }),
    'बिजली डेढ़ हज़ार'
  );
  assert.equal(
    i18n.spokenEntry('en', { kind: 'credit', amount: 2500, partyName: 'Ramesh' }),
    'Ramesh ko two and a half thousand udhaar'
  );
});

test('the save confirmation reports the new udhaar total', () => {
  assert.equal(
    i18n.spokenSaved('hi', [{ customerId: 4 }], [{ id: 4, name: 'रमेश', outstanding: 7000 }]),
    'हो गया। रमेश का सात हज़ार उधार बाकी है।'
  );
  assert.equal(
    i18n.spokenSaved('mr', [{ customerId: 4 }], [{ id: 4, name: 'रमेश', outstanding: 7000 }]),
    'झालं. रमेशचं सात हजार उधार बाकी आहे.'
  );
  assert.equal(i18n.spokenSaved('en', [{ customerId: 4 }], []), 'Done.');
  assert.equal(i18n.spokenSaved('hi', [], []), 'हो गया।');
});

test('clarifying questions are spoken as the question only', () => {
  assert.equal(
    i18n.spokenQuestion('hi', { key: 'missing_customer_name', params: { role: 'payment' } }),
    'किसने पैसे दिए?'
  );
  assert.equal(
    i18n.spokenQuestion('mr', { key: 'missing_customer_name', params: { role: 'payment' } }),
    'कोणी पैसे दिले?'
  );
  assert.equal(
    i18n.spokenQuestion('hi', { key: 'missing_amount', params: { bills: 5 } }),
    'बिक्री कितने की हुई?'
  );
  assert.equal(
    i18n.spokenQuestion('mr', { key: 'missing_amount', params: { bills: 5 } }),
    'विक्री किती झाली?'
  );
  assert.equal(
    i18n.spokenQuestion('en', { key: 'missing_customer_name', params: { role: 'credit' } }),
    'Whose udhaar is this?'
  );
  assert.equal(
    i18n.spokenQuestion('hi', { key: 'similar_name', params: { name: 'रमेश' } }),
    'रमेश सही नाम है?'
  );
});

test('an Ask answer is one sentence with the number spoken', () => {
  assert.equal(
    i18n.spokenAnswer('hi', 'आज की कुल बिक्री ₹6,000 है। कल 2 बिल और थे।'),
    'आज की कुल बिक्री छह हज़ार है।'
  );
  assert.equal(
    i18n.spokenAnswer('mr', 'आजची विक्री ₹६,५०० आहे.'),
    'आजची विक्री सहा हजार पाचशे आहे.'
  );
  assert.equal(i18n.spokenAnswer('en', 'No sales today.'), 'No sales today.');
  assert.equal(i18n.spokenAnswer('en', ''), '');
});

test('the assistant labels and switch text exist in every language', () => {
  for (const lang of ['en', 'hi', 'mr']) {
    assert.ok(i18n.t(lang, 'voiceNatural').length > 0, `${lang} natural label`);
    assert.ok(i18n.t(lang, 'voiceBrowser').length > 0, `${lang} browser label`);
    assert.ok(i18n.t(lang, 'readAloud').length > 0, `${lang} switch label`);
    assert.ok(i18n.t(lang, 'readAloudSub').length > 0, `${lang} switch help`);
  }
});
