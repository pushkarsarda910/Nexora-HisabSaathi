'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeName, transliterateDevanagari } = require('../server/names');

test('the same name in Latin and Devanagari has one identity', () => {
  assert.equal(normalizeName('Ramesh'), 'ramesh');
  assert.equal(normalizeName('रमेश'), 'ramesh');
  assert.equal(normalizeName('रमेशला'), 'rameshala', 'parser strips the case ending first');
  assert.equal(normalizeName('सुरेश'), 'suresh');
  assert.equal(normalizeName('Suresh'), 'suresh');
  assert.equal(normalizeName('राम'), 'ram');
});

test('transliteration handles common name endings', () => {
  assert.equal(transliterateDevanagari('रमेश'), 'ramesh');
  assert.equal(transliterateDevanagari('सुनीता'), 'sunita');
});
