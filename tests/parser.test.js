'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const parser = require('../server/parser');

const TODAY = '2026-11-29';

function parse(text, options = {}) {
  return parser.parseText(text, { localDate: TODAY, lang: 'en', customers: [], ...options });
}

test('the shopkeeper example yields four separate entries', () => {
  const draft = parse(
    'Aaj total bikri 6000 hui, 5 bills. Ramesh ko 2000 udhaar, ek purane customer se 1000 mile, bijli 1500.'
  );
  assert.deepEqual(
    draft.entries.map((e) => e.kind),
    ['sale', 'credit', 'payment', 'expense']
  );
  assert.deepEqual(
    draft.entries.map((e) => e.amount),
    [6000, 2000, 1000, 1500]
  );
  assert.equal(draft.entries[0].billCount, 5);
  assert.equal(draft.entries[1].partyName, 'Ramesh');
  assert.equal(draft.entries[3].category, 'electricity');
  assert.deepEqual(draft.totals, {
    sales: 6000,
    payments: 1000,
    credit: 2000,
    expenses: 1500,
    bills: 5,
  });
  const nameQuestion = draft.questions.find((q) => q.key === 'missing_customer_name');
  assert.ok(nameQuestion);
  assert.equal(nameQuestion.blocking, false);
});

test('Indian number words and scales are understood', () => {
  assert.equal(parse('bikri dedh hazaar').entries[0].amount, 1500);
  assert.equal(parse('bikri paanch sau').entries[0].amount, 500);
  assert.equal(parse('bikri ek lakh').entries[0].amount, 100000);
  assert.equal(parse('bikri 6k').entries[0].amount, 6000);
  assert.equal(parse('bikri 1.5 lakh').entries[0].amount, 150000);
});

test('Hindi and Marathi phrases are understood', () => {
  assert.equal(parse('आज बिक्री 6000 हुई').entries[0].kind, 'sale');
  assert.equal(parse('रमेशला 2000 उधार').entries[0].partyName, 'रमेश');
  assert.equal(parse('आज विक्री 6000, वीज 1500').entries[1].category, 'electricity');
  const full = parse(
    'आज कुल बिक्री 6000 हुई, 5 बिल। रमेश को 2000 उधार, एक पुराने ग्राहक से 1000 मिले, बिजली 1500।',
    { lang: 'hi' }
  );
  assert.deepEqual(
    full.entries.map((e) => e.amount),
    [6000, 2000, 1000, 1500],
    'एक should not be mistaken for the payment amount'
  );
});

test('dates and bill-only sales are handled', () => {
  const draft = parse('kal 5 bills, bikri 2500');
  assert.equal(draft.entries[0].billCount, 5);
  assert.ok(
    draft.questions.some((q) => q.key === 'ambiguous_date'),
    'kal should ask which day was meant'
  );
});

test('one continuous utterance is split into separate transactions', () => {
  const draft = parse(
    'aaj total bikri 6000 hui 5 bills ramesh ko 2000 udhaar bijli 1500 kharcha'
  );
  assert.deepEqual(
    draft.entries.map((e) => e.kind),
    ['sale', 'credit', 'expense']
  );
  assert.deepEqual(
    draft.entries.map((e) => e.amount),
    [6000, 2000, 1500]
  );
  assert.equal(draft.entries[0].billCount, 5);
  assert.equal(draft.entries[1].partyName, 'Ramesh');
  assert.equal(draft.entries[2].category, 'electricity');
});

test('given-to someone is a separate credit, not part of the sale', () => {
  for (const text of [
    'today sale 5000 4000 given to Ramesh',
    'आज बिक्री 5000, रमेश को 4000 दिया',
    'आज विक्री 5000, रमेशला 4000 दिले',
  ]) {
    const draft = parse(text);
    assert.deepEqual(draft.entries.map((e) => e.kind), ['sale', 'credit']);
    assert.deepEqual(draft.entries.map((e) => e.amount), [5000, 4000]);
    assert.ok(draft.entries[1].partyName, `customer name missing for: ${text}`);
  }
});

test('common speech-engine mistakes are cleaned up', () => {
  assert.equal(parse('today sale six triple zero').entries[0].amount, 6000);
  assert.equal(parse('today sale 6 0 0 0').entries[0].amount, 6000);
  assert.equal(parse('sail 6000').entries[0].kind, 'sale');
  assert.equal(parse('cell 6000').entries[0].kind, 'sale');
  assert.equal(parse('today kharach 1500').entries[0].kind, 'expense');
  assert.equal(parse('Ramesh ko udhari 2000').entries[0].kind, 'credit');
});

test('dictation inputs with missing punctuation and mixed scripts are understood', () => {
  const cases = [
    ['aaj total bikri 6000 hui 5 bills ramesh ko 2000 udhaar', 6000, 5, 2000],
    ['आज की बिक्री ६००० रुपये', 6000, 0, 0],
    ['आज एकूण विक्री सहा हजार झाली', 6000, 0, 0],
  ];
  for (const [text, sales, bills, credit] of cases) {
    const draft = parse(text);
    assert.equal(draft.totals.sales, sales, `sales for: ${text}`);
    assert.equal(draft.totals.bills, bills, `bills for: ${text}`);
    assert.equal(draft.totals.credit, credit, `credit for: ${text}`);
  }
});

test('filler words are ignored', () => {
  const draft = parse('actually today sales 6000 hmm bijli 1500');
  assert.equal(draft.totals.sales, 6000);
  assert.equal(draft.totals.expenses, 1500);
});

test('English and Marathi name the customer for gave and paid phrases', () => {
  const gave = parse('I gave Ramesh 2000');
  assert.equal(gave.entries[0].kind, 'credit');
  assert.equal(gave.entries[0].partyName, 'Ramesh');

  const paid = parse('Ramesh paid me 1000');
  assert.equal(paid.entries[0].kind, 'payment');
  assert.equal(paid.entries[0].partyName, 'Ramesh');

  const marathi = parse('आजची विक्री ६००० रुपये, रमेशला २००० दिले, वीज १५००');
  assert.deepEqual(
    marathi.entries.map((e) => e.kind),
    ['sale', 'credit', 'expense']
  );
  assert.equal(marathi.entries[1].partyName, 'रमेश');
  assert.equal(marathi.entries[2].category, 'electricity');
});

test('payments received from a named customer work in both scripts', () => {
  for (const text of [
    'Suraj se do hazaar aaye',
    'सूरज से दो हजार आए',
    'Ramesh se 2000 mile',
  ]) {
    const draft = parse(text);
    assert.equal(draft.totals.payments, 2000, `payment for: ${text}`);
    assert.ok(draft.entries[0].partyName, `customer missing for: ${text}`);
    assert.equal(draft.questions.length, 0, `unexpected question for: ${text}`);
  }
});

test('one breath with income, expense and credit separates all three', () => {
  const cases = [
    'today income 5000 expenditure 1500 credit 2000 ramesh',
    'aaj aay 5000 kharch 1500 udhaar 2000 ramesh',
    'आज आय 5000 खर्च 1500 उधार 2000 रमेश',
  ];
  for (const text of cases) {
    const draft = parse(text);
    assert.deepEqual(
      draft.entries.map((e) => e.kind),
      ['sale', 'expense', 'credit'],
      text
    );
    assert.deepEqual(
      draft.entries.map((e) => e.amount),
      [5000, 1500, 2000],
      text
    );
    assert.ok(draft.entries[2].partyName, `customer missing for ${text}`);
  }
});

test('a paid electricity bill is an expense, including ASR number words', () => {
  for (const text of ['dead हजार light bill भरला', 'डेढ़ हजार लाइट बिल भरला']) {
    const draft = parse(text);
    assert.equal(draft.entries[0].kind, 'expense');
    assert.equal(draft.entries[0].amount, 1500);
    assert.equal(draft.entries[0].category, 'electricity');
  }
  for (const text of ['रमेशला 2000 भरला', 'रमेशने 2000 भरला', 'दो हजार भरले']) {
    const draft = parse(text);
    assert.equal(draft.entries[0].kind, 'expense', text);
    assert.equal(draft.entries[0].amount, 2000, text);
  }
});

test('unrecognized text asks instead of saving something invented', () => {
  const draft = parse('kuch bhi random text');
  assert.equal(draft.entries.length, 0);
  assert.ok(draft.questions.some((q) => q.key === 'nothing_understood'));
});

test('half sentences ask one blocking question and never guess', () => {
  for (const text of ['Ramesh ko', 'aaj', 'kal', 'udhaar', '2000', 'ko 500']) {
    const draft = parse(text);
    const blocking = draft.questions.filter((q) => q.blocking);
    assert.ok(blocking.length >= 1, `expected a question for: ${text}`);
    // Nothing may be saved while a blocking question is open.
    assert.ok(
      draft.entries.length === 0 || blocking.length > 0,
      `half input produced a saveable draft: ${text}`
    );
  }

  const bareAmount = parse('2000');
  assert.equal(bareAmount.entries[0].kind, 'unknown');
  assert.ok(bareAmount.questions.some((q) => q.key === 'unknown_kind' && q.blocking));

  const bareUdhaar = parse('Ramesh ko udhaar');
  assert.equal(bareUdhaar.entries[0].kind, 'credit');
  assert.equal(bareUdhaar.entries[0].partyName, 'Ramesh');
  assert.ok(bareUdhaar.questions.some((q) => q.key === 'missing_amount' && q.blocking));

  const unnamedUdhaar = parse('udhaar 2000');
  assert.ok(
    unnamedUdhaar.questions.some(
      (q) => q.key === 'missing_customer_name' && q.blocking
    )
  );
});

test('two amounts in one clause ask instead of picking one', () => {
  const draft = parse('sale 6000 4000');
  const question = draft.questions.find((q) => q.key === 'ambiguous_amount');
  assert.ok(question, 'ambiguous amount question missing');
  assert.equal(question.blocking, true);
  assert.deepEqual(
    question.options.map((o) => Number(o.value)),
    [6000, 4000]
  );
});

test('customer names survive ASR splitting and full names are kept', () => {
  assert.equal(parse('Ramesh Kumar ko 2000 udhaar').entries[0].partyName, 'Ramesh Kumar');
  assert.equal(parse('रमेश कुमार को 2000 उधार').entries[0].partyName, 'रमेश कुमार');
  assert.equal(parse('Suresh se 500 mile').entries[0].partyName, 'Suresh');
  // A day word must never become a customer name.
  const draft = parse('kal ko 2000 udhaar');
  assert.ok(
    draft.questions.some((q) => q.key === 'missing_customer_name'),
    'kal should not be treated as a name'
  );
});

test('repeated speech chunks are not saved twice, mixed amounts stay separate', () => {
  const repeated = parse('bikri 6000 bikri 6000');
  assert.equal(repeated.entries.length, 1);
  assert.equal(repeated.totals.sales, 6000);

  const mixed = parse('bikri 1000 aur kharcha 1000');
  assert.deepEqual(mixed.entries.map((e) => e.kind), ['sale', 'expense']);
  assert.deepEqual(mixed.entries.map((e) => e.amount), [1000, 1000]);
});

test('more speech-engine mishearings are corrected', () => {
  assert.equal(parse('sell 6000').entries[0].kind, 'sale');
  assert.equal(parse('today karcha 1500').entries[0].kind, 'expense');
  assert.equal(parse('Ramesh ko oodhar 500').entries[0].kind, 'credit');
  assert.equal(parse('Ramesh ko oodhar 500').entries[0].partyName, 'Ramesh');
  assert.equal(parse('Suresh se 800 paymen mila').entries[0].kind, 'payment');
});
