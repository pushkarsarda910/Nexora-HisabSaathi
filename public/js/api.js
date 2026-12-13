async function request(path, { method = 'GET', body } = {}) {
  const options = {
    method,
    credentials: 'same-origin',
    headers: {},
  };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(path, options);
  } catch (err) {
    const error = new Error('network_error');
    error.code = 'network_error';
    error.cause = err;
    throw error;
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const error = new Error((data && data.error) || `http_${response.status}`);
    error.status = response.status;
    error.code = (data && data.error) || `http_${response.status}`;
    error.data = data;
    throw error;
  }
  return data;
}

const api = {
  config: () => request('/api/config'),
  health: () => request('/api/health'),
  me: () => request('/api/me'),
  signup: (username, password, lang) =>
    request('/api/auth/signup', { method: 'POST', body: { username, password, lang } }),
  login: (username, password) =>
    request('/api/auth/login', { method: 'POST', body: { username, password } }),
  logout: () => request('/api/auth/logout', { method: 'POST', body: {} }),
  demoStatus: () => request('/api/demo/status'),
  loadDemo: () => request('/api/demo/load', { method: 'POST', body: {} }),
  removeDemo: () => request('/api/demo', { method: 'DELETE', body: {} }),
  setLang: (lang) => request('/api/me', { method: 'PATCH', body: { lang } }),
  home: (date) => request(`/api/home?date=${encodeURIComponent(date)}`),
  dayClose: (date) => request(`/api/day-close?date=${encodeURIComponent(date)}`),
  closeDay: (date) =>
    request('/api/day-close', { method: 'POST', body: { date } }),
  customers: () => request('/api/customers'),
  customer: (id) => request(`/api/customers/${encodeURIComponent(id)}`),
  setCustomerLimit: (id, creditLimit) =>
    request(`/api/customers/${encodeURIComponent(id)}/limit`, {
      method: 'PATCH',
      body: { creditLimit },
    }),
  deleteCustomer: (id) =>
    request(`/api/customers/${encodeURIComponent(id)}`, { method: 'DELETE', body: {} }),
  addPayment: (id, amount, date, note) =>
    request(`/api/customers/${encodeURIComponent(id)}/payments`, {
      method: 'POST',
      body: { amount, date, note },
    }),
  reports: (range, date) =>
    request(`/api/reports?range=${encodeURIComponent(range)}&date=${encodeURIComponent(date)}`),
  parse: (text, lang, localDate, source) =>
    request('/api/parse', { method: 'POST', body: { text, lang, localDate, source } }),
  saveEntries: (entries, rawText, localDate, requestKey) =>
    request('/api/entries', {
      method: 'POST',
      body: { entries, rawText, localDate, requestKey },
    }),
  updateEntry: (id, fields) =>
    request(`/api/entries/${encodeURIComponent(id)}`, { method: 'PATCH', body: fields }),
  deleteEntry: (id) =>
    request(`/api/entries/${encodeURIComponent(id)}`, { method: 'DELETE', body: {} }),
  undoEntries: (ids, localDate) =>
    request('/api/entries/undo', { method: 'POST', body: { ids, date: localDate } }),
  ask: (text, lang, localDate) =>
    request('/api/ask', { method: 'POST', body: { text, lang, localDate } }),
};

export default api;
