'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

test('friendly server errors map to their message keys', async () => {
  const { errorKeyFor } = await import('../public/js/errors.mjs');
  assert.equal(errorKeyFor({ code: 'network_error' }), 'errorNetwork');
  assert.equal(errorKeyFor({ code: 'server_error' }), 'errorServer');
  assert.equal(errorKeyFor({ code: 'validation_failed' }), 'errorValidation');
  assert.equal(errorKeyFor({ code: 'payload_too_large' }), 'errorTooLong');
  assert.equal(errorKeyFor({ code: 'too_many_entries' }), 'errorTooMany');
  assert.equal(errorKeyFor({ code: 'rate_limited' }), 'errorRateLimited');
});

test('unknown and missing errors fall back to the generic message', async () => {
  const { errorKeyFor } = await import('../public/js/errors.mjs');
  assert.equal(errorKeyFor({ code: 'mystery' }), 'errorGeneric');
  assert.equal(errorKeyFor(new Error('boom')), 'errorGeneric');
  assert.equal(errorKeyFor(null), 'errorGeneric');
  assert.equal(errorKeyFor(undefined), 'errorGeneric');
});
