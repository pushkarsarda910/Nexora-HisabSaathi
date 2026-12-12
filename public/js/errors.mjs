const ERROR_KEYS = {
  network_error: 'errorNetwork',
  server_error: 'errorServer',
  validation_failed: 'errorValidation',
  payload_too_large: 'errorTooLong',
  too_many_entries: 'errorTooMany',
  rate_limited: 'errorRateLimited',
};

export function errorKeyFor(err) {
  return (err && ERROR_KEYS[err.code]) || 'errorGeneric';
}
