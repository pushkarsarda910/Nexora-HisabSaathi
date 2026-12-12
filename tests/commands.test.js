'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

let commandFromText;

test('spoken review commands load', async () => {
  ({ commandFromText } = await import('../public/js/commands.mjs'));
  assert.equal(typeof commandFromText, 'function');
});

test('English save, edit and cancel commands are recognized', async () => {
  const { commandFromText: parse } = await import('../public/js/commands.mjs');
  assert.equal(parse('save'), 'save');
  assert.equal(parse('Save it.'), 'save');
  assert.equal(parse('please edit the amount'), 'edit');
  assert.equal(parse('cancel'), 'cancel');
  assert.equal(parse('quit'), 'cancel');
  assert.equal(parse('hello there'), null);
  assert.equal(parse(''), null);
});

test('Hindi and Hinglish commands are recognized', async () => {
  const { commandFromText: parse } = await import('../public/js/commands.mjs');
  assert.equal(parse('सेव करो'), 'save');
  assert.equal(parse('जतन करो'), 'save');
  assert.equal(parse('बदलो'), 'edit');
  assert.equal(parse('सुधार करो'), 'edit');
  assert.equal(parse('रद्द करो'), 'cancel');
  assert.equal(parse('badal do'), 'edit');
  assert.equal(parse('chhodo'), 'cancel');
});

test('cancel wins over other words in the same breath', async () => {
  const { commandFromText: parse } = await import('../public/js/commands.mjs');
  assert.equal(parse('save nahi cancel karo'), 'cancel');
});
