'use strict';

const path = require('node:path');
const express = require('express');
const ExcelJS = require('exceljs');
const {
  DB_PATH,
  getCustomers,
  getCustomer,
  deleteCustomer,
  setCustomerCreditLimit,
  customerBalances,
  customerLedger,
  customerDetail,
  homeSummary,
  closeDay,
  dayCloseStatus,
  report,
  insertEntries,
  insertEntriesOnce,
  getEntry,
  updateEntry,
  deleteEntry,
  deleteEntries,
  demoActive,
  deleteDemoEntries,
  getUserById,
  updateUserLang,
  cleanupSessions,
} = require('./db');
const auth = require('./auth');
const parser = require('./parser');
const llm = require('./llm');
const tts = require('./tts');
const { answerQuestion, transactionsFor } = require('./ask');

const app = express();
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const VERSION = '1.0.0';
const LANGS = new Set(['en', 'hi', 'mr']);

app.disable('x-powered-by');
app.set('etag', true);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'microphone=(self), camera=(), geolocation=()');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "media-src 'self' blob:",
      "connect-src 'self'",
      "font-src 'self'",
      "manifest-src 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join('; ')
  );
  next();
});

app.use(express.json({ limit: '256kb' }));
app.use(express.urlencoded({ extended: false, limit: '64kb' }));

// Reject cross-site state changes. Same-origin browser fetches include Origin;
// curl and health checks normally do not, so those are allowed.
app.use((req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.headers.origin;
  if (!origin) return next();
  try {
    const url = new URL(origin);
    if (url.host === req.headers.host) return next();
  } catch {
  }
  return res.status(403).json({ error: 'bad_origin' });
});

function validLang(value, fallback = 'en') {
  return LANGS.has(value) ? value : fallback;
}

function cleanText(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function localDateOf(value) {
  return parser.isValidDate(value) ? value : parser.todayIso();
}

function publicUser(user) {
  return { id: user.id, username: user.username, lang: user.lang };
}

function engineResponse(overrides = {}) {
  const info = llm.engineInfo();
  return {
    ...info,
    labelKey: info.mode === 'ai' ? 'engineAI' : 'engineDemo',
    ...overrides,
  };
}

// Speech recognition can mishear digits, so every voice-derived amount is
// shown with a "please check" badge on the confirmation card.
function markVoiceDraft(draft, source) {
  if (source === 'voice') {
    for (const entry of draft.entries) {
      if (entry.amount > 0) entry.amountUncertain = true;
    }
  }
  return draft;
}

function parseThrottle(req, res, next) {
  if (!req.user) return next();
  const now = Date.now();
  const key = req.user.id;
  const row = parseThrottles.get(key);
  if (!row || now - row.start > 60 * 1000) {
    parseThrottles.set(key, { start: now, count: 1 });
    return next();
  }
  row.count += 1;
  if (row.count > 30) {
    return res.status(429).json({ error: 'rate_limited' });
  }
  return next();
}
const parseThrottles = new Map();

app.get('/api/health', (req, res) => {
  try {
    require('./db').db.prepare('SELECT 1').get();
    res.json({ ok: true, engine: llm.aiConfigured() ? 'ai' : 'demo', version: VERSION });
  } catch {
    res.status(500).json({ ok: false, error: 'db_unavailable' });
  }
});

app.get('/api/config', (req, res) => {
  res.json({
    engine: engineResponse(),
    version: VERSION,
    categories: parser.CATEGORY_KEYS,
  });
});

/**
 * Natural voice for the assistant. Text is never logged. Repeated phrases are
 * served from a small in-memory cache; users get 60 phrases a minute.
 */
app.post('/api/tts', auth.requireAuth, async (req, res) => {
  const body = req.body || {};
  const text = tts.normalizeText(body.text);
  const lang = validLang(body.lang, req.user.lang);
  if (!text) return res.status(400).json({ error: 'empty_text' });
  if (text.length > tts.MAX_TEXT) return res.status(400).json({ error: 'text_too_long' });
  if (!tts.allowed(req.user.id)) return res.status(429).json({ error: 'rate_limited' });

  try {
    const result = await tts.speak(text, lang);
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', String(result.audio.length));
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-TTS-Voice', result.voice);
    res.setHeader('X-TTS-Cached', result.cached ? '1' : '0');
    return res.end(result.audio);
  } catch (err) {
    // The message never contains the phrase; only the failure code is logged.
    console.warn('[tts] unavailable:', (err && err.code) || 'error');
    return res.status(503).json({ error: 'tts_unavailable' });
  }
});

app.post('/api/auth/signup', (req, res) => {
  const body = req.body || {};
  const username = cleanText(body.username, 32);
  const password = typeof body.password === 'string' ? body.password : '';
  const lang = validLang(body.lang, 'en');

  if (!/^[A-Za-z0-9._-]{3,32}$/.test(username)) {
    return res.status(400).json({ error: 'invalid_username' });
  }
  if (password.length < 6 || password.length > 200) {
    return res.status(400).json({ error: 'weak_password' });
  }
  if (auth.tooManyAttempts(req, username)) {
    return res.status(429).json({ error: 'rate_limited' });
  }

  try {
    const passwordHash = auth.hashPassword(password);
    const created = require('./db').createUser({
      username,
      passwordHash,
      lang,
    });
    auth.clearAttempts(req, username);
    cleanupSessions();
    auth.startSession(res, created.id);
    return res.status(201).json({
      user: publicUser(created),
      engine: engineResponse(),
    });
  } catch (err) {
    if (String(err && err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'username_taken' });
    }
    throw err;
  }
});

app.post('/api/auth/login', (req, res) => {
  const body = req.body || {};
  const username = cleanText(body.username, 32);
  const password = typeof body.password === 'string' ? body.password : '';
  if (!username || !password) {
    return res.status(400).json({ error: 'missing_credentials' });
  }
  if (auth.tooManyAttempts(req, username)) {
    return res.status(429).json({ error: 'rate_limited' });
  }

  const user = require('./db').findUserByUsername(username);
  if (!user) {
    auth.burnPasswordCheck(password);
    return res.status(401).json({ error: 'invalid_credentials' });
  }
  if (!auth.verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'invalid_credentials' });
  }

  auth.clearAttempts(req, username);
  auth.startSession(res, user.id);
  return res.json({
    user: publicUser(user),
    engine: engineResponse(),
  });
});

app.post('/api/auth/logout', (req, res) => {
  auth.endSession(req, res);
  res.json({ ok: true });
});

app.get('/api/me', (req, res) => {
  const session = auth.readSession(req);
  if (!session) return res.status(401).json({ error: 'unauthorized' });
  const user = getUserById(session.user.id);
  if (!user) return res.status(401).json({ error: 'unauthorized' });
  return res.json({ user: publicUser(user), engine: engineResponse() });
});

app.patch('/api/me', auth.requireAuth, (req, res) => {
  const lang = validLang(req.body && req.body.lang, null);
  if (!lang) return res.status(400).json({ error: 'invalid_language' });
  updateUserLang(req.user.id, lang);
  res.json({ user: { ...req.user, lang }, engine: engineResponse() });
});

app.get('/api/home', auth.requireAuth, (req, res) => {
  const date = localDateOf(req.query.date);
  res.json({
    ...homeSummary(req.user.id, date),
    lang: req.user.lang,
  });
});

app.get('/api/day-close', auth.requireAuth, (req, res) => {
  const date = localDateOf(req.query.date);
  res.json({ date, ...dayCloseStatus(req.user.id, date) });
});

app.post('/api/day-close', auth.requireAuth, (req, res) => {
  const date = localDateOf(req.body && req.body.date);
  const status = closeDay(req.user.id, date);
  res.json({ date, ...status });
});

app.post('/api/parse', auth.requireAuth, parseThrottle, async (req, res, next) => {
  try {
    const body = req.body || {};
    const text = cleanText(body.text, 2000);
    if (!text) return res.status(400).json({ error: 'empty_text' });
    const lang = validLang(body.lang, req.user.lang);
    const localDate = localDateOf(body.localDate);
    const customers = getCustomers(req.user.id);

    // Optional: when a key is configured and this came from the browser mic,
    // clean speech-engine mistakes before parsing. Never pretend it is live
    // when no key is set.
    let workingText = text;
    let correctedBy = null;
    if (body.source === 'voice' && llm.aiConfigured()) {
      try {
        const cleaned = await llm.cleanTranscript({ text, lang, customers });
        workingText = cleaned.text;
        correctedBy = cleaned.model;
      } catch (err) {
        console.warn('[parse] transcript cleanup failed, using original:', err.message);
      }
    }

    if (llm.aiConfigured()) {
      try {
        const result = await llm.extractWithLlm({
          text: workingText,
          lang,
          localDate,
          customers,
        });
        const entries = result.entries;
        const rule = parser.parseEntries(workingText, { localDate, lang });

        // Preserve bill counts and ambiguous-date warnings that rules catch
        // reliably, even when the model extracted the amounts.
        const ruleBills = rule.entries.reduce((sum, e) => sum + (e.billCount || 0), 0);
        if (ruleBills > 0) {
          const sale = entries.find((e) => e.kind === 'sale');
          if (sale && !sale.billCount) sale.billCount = ruleBills;
        }
        const hints = [...new Set(rule.entries.map((e) => e.dateHint).filter(Boolean))];
        if (hints.length) {
          for (const entry of entries) {
            if (!entry.dateHint) {
              entry.dateHint = hints[0];
              entry.dateUncertain = true;
            }
          }
        }

        const draft = markVoiceDraft(
          parser.finalizeDraft(entries, { localDate, customers, rawText: workingText }),
          body.source
        );
        return res.json({
          ...draft,
          text: workingText,
          localDate,
          lang,
          engine: {
            mode: 'ai',
            configured: true,
            model: result.model,
            labelKey: correctedBy ? 'engineAICorrected' : 'engineAI',
          },
        });
      } catch (err) {
        console.warn('[parse] AI extraction failed, using built-in parser:', err.message);
        const draft = markVoiceDraft(
          parser.parseText(workingText, { localDate, lang, customers }),
          body.source
        );
        return res.json({
          ...draft,
          text: workingText,
          localDate,
          lang,
          engine: {
            mode: 'demo',
            configured: true,
            model: llm.aiModel(),
            labelKey: 'engineDemoFallback',
          },
        });
      }
    }

    const draft = markVoiceDraft(
      parser.parseText(workingText, { localDate, lang, customers }),
      body.source
    );
    return res.json({
      ...draft,
      text: workingText,
      localDate,
      lang,
      engine: {
        mode: 'demo',
        configured: false,
        model: null,
        labelKey: 'engineDemo',
      },
    });
  } catch (err) {
    next(err);
  }
});

function validateEntry(raw, index) {
  const fields = [];
  const kind = raw && raw.kind;
  if (!['sale', 'payment', 'credit', 'expense'].includes(kind)) {
    fields.push({ index, field: 'kind', code: 'invalid_kind' });
  }

  const amount = Number(raw && raw.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000000) {
    fields.push({ index, field: 'amount', code: 'invalid_amount' });
  }

  const date = raw && raw.date;
  if (!parser.isValidDate(date)) {
    fields.push({ index, field: 'date', code: 'invalid_date' });
  }

  let billCount = null;
  if (kind === 'sale' && raw && raw.billCount !== undefined && raw.billCount !== null && raw.billCount !== '') {
    const n = Number(raw.billCount);
    if (!Number.isFinite(n) || n < 0 || n > 10000 || !Number.isInteger(n)) {
      fields.push({ index, field: 'billCount', code: 'invalid_bill_count' });
    } else {
      billCount = n || null;
    }
  }

  const partyName = cleanText(raw && raw.partyName, 80);
  if (kind === 'credit' && !partyName) {
    fields.push({ index, field: 'partyName', code: 'customer_required' });
  }

  let category = null;
  if (kind === 'expense') {
    category = parser.CATEGORY_KEYS.includes(raw && raw.category) ? raw.category : 'other';
  }

  return {
    errors: fields,
    entry: {
      kind,
      amount: Math.round(amount * 100) / 100,
      billCount,
      partyName: partyName || null,
      category,
      date,
      note: cleanText(raw && raw.note, 500) || null,
    },
  };
}

app.post('/api/entries', auth.requireAuth, (req, res, next) => {
  try {
    const body = req.body || {};
    if (!Array.isArray(body.entries) || !body.entries.length) {
      return res.status(400).json({ error: 'no_entries' });
    }
    if (body.entries.length > 30) {
      return res.status(400).json({ error: 'too_many_entries' });
    }

    const errors = [];
    const clean = [];
    body.entries.forEach((raw, index) => {
      const result = validateEntry(raw, index);
      errors.push(...result.errors);
      clean.push(result.entry);
    });
    if (errors.length) {
      return res.status(400).json({ error: 'validation_failed', fields: errors });
    }

    const rawText = cleanText(body.rawText, 2000) || clean.map((e) => e.note).filter(Boolean).join(' · ');
    const requestKey = cleanText(body.requestKey, 120) || '';
    const { saved, duplicate } = insertEntriesOnce(req.user.id, clean, rawText, requestKey);
    const date = localDateOf(body.localDate);
    return res.status(duplicate ? 200 : 201).json({
      duplicate,
      saved: saved.map((entry) => ({
        id: entry.id,
        kind: entry.kind,
        amount: entry.amount,
        billCount: entry.billCount,
        category: entry.category,
        date: entry.date,
        partyName: entry.partyName,
        customerId: entry.customerId,
        isDemo: Boolean(entry.isDemo),
      })),
      balances: customerBalances(req.user.id),
      summary: homeSummary(req.user.id, date),
    });
  } catch (err) {
    next(err);
  }
});

function entryPayload(userId, date) {
  return {
    summary: homeSummary(userId, date),
    balances: customerBalances(userId),
  };
}

app.post('/api/entries/undo', auth.requireAuth, (req, res) => {
  const raw = req.body && req.body.ids;
  if (!Array.isArray(raw) || !raw.length || raw.length > 30) {
    return res.status(400).json({ error: 'invalid_ids' });
  }
  const ids = raw.map(Number).filter((id) => Number.isInteger(id) && id > 0);
  if (ids.length !== raw.length) return res.status(400).json({ error: 'invalid_ids' });
  const removed = deleteEntries(req.user.id, ids);
  return res.json({ ok: true, removed, ...entryPayload(req.user.id, localDateOf(req.body.date)) });
});

app.patch('/api/entries/:id', auth.requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'invalid_id' });
  const existing = getEntry(req.user.id, id);
  if (!existing) return res.status(404).json({ error: 'not_found' });

  const body = req.body || {};
  const amount = Number(body.amount);
  const date = String(body.date || '');
  const partyName = cleanText(body.partyName, 80);
  const fields = [];
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000000) {
    fields.push({ field: 'amount', code: 'invalid_amount' });
  }
  if (!parser.isValidDate(date)) fields.push({ field: 'date', code: 'invalid_date' });
  if (existing.kind === 'credit' && !partyName) {
    fields.push({ field: 'partyName', code: 'customer_required' });
  }
  if (fields.length) return res.status(400).json({ error: 'validation_failed', fields });

  const entry = updateEntry(req.user.id, id, {
    amount: Math.round(amount * 100) / 100,
    date,
    partyName: partyName || null,
    category:
      existing.kind === 'expense' && parser.CATEGORY_KEYS.includes(body.category)
        ? body.category
        : existing.category || 'other',
    note: cleanText(body.note, 500) || null,
  });
  return res.json({ entry, ...entryPayload(req.user.id, localDateOf(date)) });
});

app.delete('/api/entries/:id', auth.requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'invalid_id' });
  const removed = deleteEntry(req.user.id, id);
  if (!removed) return res.status(404).json({ error: 'not_found' });
  return res.json({ ok: true, ...entryPayload(req.user.id, localDateOf(req.body && req.body.date)) });
});

function demoEntriesFor(localDate) {
  const day = (n) => parser.addDays(localDate, -n);
  return [
    { kind: 'sale', amount: 4500, billCount: 3, date: day(13) },
    { kind: 'credit', amount: 2000, partyName: 'Ramesh', date: day(12) },
    { kind: 'expense', amount: 1200, category: 'electricity', date: day(11) },
    { kind: 'sale', amount: 3200, billCount: 2, date: day(10) },
    { kind: 'payment', amount: 500, partyName: 'Ramesh', date: day(9) },
    { kind: 'credit', amount: 1500, partyName: 'Suresh', date: day(8) },
    { kind: 'expense', amount: 5000, category: 'rent', date: day(7) },
    { kind: 'sale', amount: 6000, billCount: 5, date: day(6) },
    { kind: 'payment', amount: 700, partyName: 'Suresh', date: day(5) },
    { kind: 'credit', amount: 3000, partyName: 'Meena', date: day(4) },
    { kind: 'expense', amount: 2000, category: 'supplies', date: day(3) },
    { kind: 'sale', amount: 2800, billCount: 2, date: day(2) },
    { kind: 'payment', amount: 1200, partyName: 'Meena', date: day(2) },
    { kind: 'expense', amount: 3000, category: 'salary', date: day(1) },
    { kind: 'sale', amount: 4100, billCount: 4, date: day(0) },
  ].map((entry) => ({ ...entry, note: 'Demo', isDemo: true }));
}

app.get('/api/demo/status', auth.requireAuth, (req, res) => {
  res.json({ active: demoActive(req.user.id) });
});

app.post('/api/demo/load', auth.requireAuth, (req, res) => {
  const date = localDateOf(req.body && req.body.date);
  if (demoActive(req.user.id)) {
    return res.json({
      loaded: 0,
      alreadyLoaded: true,
      ...entryPayload(req.user.id, date),
    });
  }
  const saved = insertEntries(
    req.user.id,
    demoEntriesFor(date),
    'Demo sample kirana data'
  );
  return res.status(201).json({
    loaded: saved.length,
    ...entryPayload(req.user.id, date),
  });
});

app.delete('/api/demo', auth.requireAuth, (req, res) => {
  const removed = deleteDemoEntries(req.user.id);
  return res.json({ removed, ...entryPayload(req.user.id, localDateOf(req.body && req.body.date)) });
});

app.get('/api/customers', auth.requireAuth, (req, res) => {
  const customers = customerBalances(req.user.id);
  res.json({
    customers,
    totalOutstanding: customers.reduce((sum, c) => sum + Math.max(0, c.outstanding), 0),
  });
});

app.get('/api/customers/:id', auth.requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'invalid_id' });
  const detail = customerDetail(req.user.id, id);
  if (!detail) return res.status(404).json({ error: 'not_found' });
  return res.json({ customer: detail });
});

app.patch('/api/customers/:id/limit', auth.requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'invalid_id' });
  const { creditLimit } = req.body || {};
  const updated = setCustomerCreditLimit(req.user.id, id, creditLimit);
  if (!updated) return res.status(404).json({ error: 'not_found' });
  return res.json({
    id: updated.id,
    creditLimit: updated.credit_limit_paise ? updated.credit_limit_paise / 100 : null,
  });
});

app.delete('/api/customers/:id', auth.requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'invalid_id' });
  const deleted = deleteCustomer(req.user.id, id);
  if (!deleted) return res.status(404).json({ error: 'not_found' });
  return res.json({ ok: true });
});

app.post('/api/customers/:id/payments', auth.requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'invalid_id' });
  const customer = getCustomer(req.user.id, id);
  if (!customer) return res.status(404).json({ error: 'not_found' });

  const amount = Number(req.body && req.body.amount);
  const date = localDateOf(req.body && req.body.date);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000000) {
    return res.status(400).json({ error: 'invalid_amount' });
  }
  if (!parser.isValidDate(req.body && req.body.date)) {
    return res.status(400).json({ error: 'invalid_date' });
  }

  insertEntries(
    req.user.id,
    [
      {
        kind: 'payment',
        amount: Math.round(amount * 100) / 100,
        billCount: null,
        partyName: customer.name,
        category: null,
        date,
        note: cleanText(req.body && req.body.note, 500) || null,
      },
    ],
    `Payment from ${customer.name}`
  );

  return res.status(201).json({ customer: customerDetail(req.user.id, id) });
});

function rangeFor(query, date) {
  const range = String(query.range || 'today');
  if (range === 'week') return { from: parser.addDays(date, -6), to: date, key: 'week' };
  if (range === 'month') {
    const [y, m] = date.split('-').map(Number);
    return {
      from: `${y}-${String(m).padStart(2, '0')}-01`,
      to: date,
      key: 'month',
    };
  }
  return { from: date, to: date, key: 'today' };
}

app.get('/api/reports', auth.requireAuth, (req, res) => {
  const date = localDateOf(req.query.date);
  const range = rangeFor(req.query, date);
  res.json({
    ...report(req.user.id, range.from, range.to),
    range: range.key,
    date,
  });
});

function csvCell(value) {
  const text = String(value ?? '');
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function csvRow(cells) {
  return cells.map(csvCell).join(',');
}

function dateValue(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return '';
  const [y, m, d] = String(iso).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function csvDate(iso) {
  const value = dateValue(iso);
  if (!value) return '';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(value);
}

app.get('/api/export/:kind', auth.requireAuth, async (req, res, next) => {
  try {
    const kind = String(req.params.kind || 'all');
    if (!['sales', 'udhaar', 'all'].includes(kind)) {
      return res.status(400).json({ error: 'invalid_export' });
    }
    const date = localDateOf(req.query.date);
    const range = rangeFor(req.query, date);
    const data = report(req.user.id, range.from, range.to);
    const ledger = customerLedger(req.user.id);
    const format = String(req.query.format || 'xlsx').toLowerCase() === 'csv' ? 'csv' : 'xlsx';

    const salesRows = data.daily.map((d) => [
      dateValue(d.date),
      d.sales,
      d.payments,
      d.credit,
      d.expenses,
      Math.round((d.payments - d.expenses) * 100) / 100,
    ]);
    const salesTotals = [
      'TOTAL',
      data.sales,
      data.payments,
      data.credit,
      data.expenses,
      data.cashIn,
    ];
    const balanceRows = ledger.map((c) => [
      c.name,
      c.credit,
      c.paid,
      c.outstanding,
      dateValue(c.lastOn),
    ]);
    const ledgerRows = ledger.flatMap((c) =>
      c.entries.map((e) => [dateValue(e.date), c.name, e.kind, e.amount, e.category || '', e.note || ''])
    );

    if (format === 'csv') {
      const salesLines = [
        csvRow(['Date', 'Sales (billed)', 'Payments received', 'Credit given', 'Expenses', 'Net cash']),
        ...data.daily.map((d) =>
          csvRow([
            csvDate(d.date),
            d.sales,
            d.payments,
            d.credit,
            d.expenses,
            Math.round((d.payments - d.expenses) * 100) / 100,
          ])
        ),
        csvRow(['TOTAL', data.sales, data.payments, data.credit, data.expenses, data.cashIn]),
      ];
      const udhaarLines = [
        csvRow(['Customer', 'Credit given', 'Payments received', 'Outstanding', 'Last entry']),
        ...ledger.map((c) =>
          csvRow([c.name, c.credit, c.paid, c.outstanding, csvDate(c.lastOn)])
        ),
        '',
        csvRow(['Customer ledger']),
        csvRow(['Date', 'Customer', 'Type', 'Amount', 'Category', 'Note']),
        ...ledgerRows.map((r) =>
          csvRow([csvDate(r[0]), r[1], r[2], r[3], r[4], r[5]])
        ),
      ];
      const sections = [];
      if (kind === 'sales' || kind === 'all') sections.push(...salesLines);
      if (kind === 'udhaar' || kind === 'all') {
        if (sections.length) sections.push('');
        sections.push(...udhaarLines);
      }
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="hisabsaathi-${kind}-${date}.csv"`
      );
      return res.send(`\uFEFF${sections.join('\r\n')}\r\n`);
    }

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'HisabSaathi';
    workbook.created = new Date();

    const addSheet = (name, headers, rows, widths, dateColumns = []) => {
      const sheet = workbook.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
      sheet.addRow(headers);
      for (const row of rows) sheet.addRow(row);
      sheet.getRow(1).font = { bold: true };
      sheet.getRow(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF6F1E6' },
      };
      sheet.columns.forEach((column, index) => {
        column.width = widths[index] || 16;
      });
      for (const index of dateColumns) {
        sheet.getColumn(index + 1).numFmt = 'dd mmm yyyy';
        sheet.getColumn(index + 1).width = 16;
      }
      sheet.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: Math.max(2, rows.length + 1), column: headers.length },
      };
      return sheet;
    };

    const sheets = [];
    if (kind === 'sales' || kind === 'all') {
      sheets.push(
        addSheet(
          'Sales',
          ['Date', 'Sales (billed)', 'Payments received', 'Credit given', 'Expenses', 'Net cash'],
          [...salesRows, salesTotals],
          [16, 16, 20, 16, 14, 14],
          [0]
        )
      );
    }
    if (kind === 'udhaar' || kind === 'all') {
      sheets.push(
        addSheet(
          'Udhaar',
          ['Customer', 'Credit given', 'Payments received', 'Outstanding', 'Last entry'],
          balanceRows,
          [24, 16, 20, 16, 16],
          [4]
        )
      );
      sheets.push(
        addSheet(
          'Customer ledger',
          ['Date', 'Customer', 'Type', 'Amount', 'Category', 'Note'],
          ledgerRows,
          [16, 24, 16, 14, 16, 40],
          [0]
        )
      );
    }
    if (kind === 'sales') {
      for (const sheet of sheets.slice(1)) workbook.removeWorksheet(sheet);
    }

    const buffer = await workbook.xlsx.writeBuffer();
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="hisabsaathi-${kind}-${date}.xlsx"`
    );
    return res.send(Buffer.from(buffer));
  } catch (err) {
    return next(err);
  }
});

app.post('/api/ask', auth.requireAuth, (req, res) => {
  const text = cleanText(req.body && req.body.text, 300);
  if (!text) return res.status(400).json({ error: 'empty_question' });
  const localDate = localDateOf(req.body && req.body.localDate);
  const lang = validLang(req.body && req.body.lang, req.user.lang);
  const result = answerQuestion(req.user.id, text, lang, localDate);
  res.json({
    ...result,
    transactions: transactionsFor(req.user.id, text, localDate, result.intent),
    engine: { mode: 'builtin', labelKey: 'builtInAnswers' },
  });
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'not_found' });
});

app.get('/api/shop-profile', auth.requireAuth, (req, res) => {
  res.json({ profile: getShopProfile(req.user.id) });
});

app.put('/api/shop-profile', auth.requireAuth, (req, res) => {
  const { shopName, phone, address, footerText } = req.body || {};
  const profile = upsertShopProfile(req.user.id, {
    shopName,
    phone,
    address,
    footerText,
  });
  res.json({ profile });
});

app.post('/api/bills/draft', auth.requireAuth, (req, res) => {
  const { text } = req.body || {};
  if (!text || typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({ error: 'empty_text' });
  }
  const draft = parseBillText(text);
  return res.json({ draft });
});

app.get('/api/bills', auth.requireAuth, (req, res) => {
  const limit = req.query.limit ? Number(req.query.limit) : 50;
  res.json({ bills: listBills(req.user.id, { limit }) });
});

app.get('/api/bills/:id', auth.requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'invalid_bill_id' });
  }
  const bill = getBill(req.user.id, id);
  if (!bill) return res.status(404).json({ error: 'not_found' });
  return res.json({ bill });
});

app.post('/api/bills', auth.requireAuth, (req, res) => {
  const {
    customerName = null,
    items = [],
    totalPaise,
    paidPaise = 0,
    localDate,
    rawText = null,
    requestKey = null,
  } = req.body || {};

  const occurredOn = parser.isValidDate(localDate) ? localDate : parser.todayIso();
  if (!Number.isFinite(Number(totalPaise)) || Number(totalPaise) <= 0) {
    return res.status(400).json({ error: 'invalid_total' });
  }
  if (!Array.isArray(items)) {
    return res.status(400).json({ error: 'invalid_items' });
  }

  try {
    const result = saveBill(req.user.id, {
      customerName,
      items,
      totalPaise: Math.round(Number(totalPaise)),
      paidPaise: Math.round(Number(paidPaise || 0)),
      occurredOn,
      rawText,
      requestKey,
    });
    return res.status(result.duplicate ? 200 : 201).json(result);
  } catch (err) {
    if (err.message === 'invalid_total' || err.message === 'invalid_paid' || err.message === 'credit_requires_customer') {
      return res.status(400).json({ error: err.message });
    }
    throw err;
  }
});

app.post('/api/bills/:id/void', auth.requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'invalid_bill_id' });
  }
  const result = voidBill(req.user.id, id);
  if (result.status === 'not_found') {
    return res.status(404).json({ error: 'not_found' });
  }
  return res.json(result);
});

app.use(
  express.static(PUBLIC_DIR, {
    index: false,
    // Keep assets uncached so a rebuilt container is picked up on reload.
    maxAge: 0,
    setHeaders(res, filePath) {
      if (filePath.endsWith('index.html') || filePath.endsWith('sw.js')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  })
);

app.get('*', (req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'invalid_json' });
  }
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'payload_too_large' });
  }
  console.error('[server]', err && err.stack ? err.stack : err);
  return res.status(500).json({ error: 'server_error' });
});

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(
    `HisabSaathi listening on http://0.0.0.0:${PORT} · engine=${llm.aiConfigured() ? 'ai' : 'demo'} · db=${DB_PATH}`
  );
});

setInterval(() => {
  try {
    cleanupSessions();
  } catch {
  }
}, 6 * 60 * 60 * 1000).unref();

function shutdown(signal) {
  console.log(`[server] ${signal} received, shutting down`);
  server.close(() => {
    try {
      require('./db').db.close();
    } catch {
    }
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 5000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

module.exports = app;
