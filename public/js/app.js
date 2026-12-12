import api from './api.js';
import {
  LANG_INFO,
  t,
  kindLabel,
  categoryLabel,
  formatMoney,
  formatNumber,
  formatDate,
  formatDateLong,
  formatMonthDay,
  localIsoDate,
  greetingKey,
} from './i18n.js';
import { voiceSupported, createRecognizer } from './voice.js';
import { commandFromText } from './commands.mjs';
import { errorKeyFor } from './errors.mjs';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const CATEGORY_KEYS = [
  'electricity',
  'rent',
  'salary',
  'transport',
  'supplies',
  'food',
  'phone',
  'utilities',
  'other',
];
const KIND_KEYS = ['sale', 'payment', 'credit', 'expense'];
const KIND_ICONS = {
  sale: 'i-sale',
  payment: 'i-payment',
  credit: 'i-credit',
  expense: 'i-expense',
  unknown: 'i-info',
};

const state = {
  lang: 'en',
  langChosen: false,
  user: null,
  engine: null,
  config: null,
  view: 'home',
  reportRange: 'today',
  exportFormat: 'xlsx',
  authMode: 'login',
  home: null,
  demoActive: false,
  dayClose: null,
  customers: [],
  customerQuery: '',
  currentCustomer: null,
  report: null,
  askMessages: [],
  askBusy: false,
  askRecognizer: null,
  askTranscript: '',
  toastTimer: null,
  readBack: false,
  entry: null,
  editEntry: null,
  undoIds: [],
  undoTimer: null,
  undoSeconds: 10,
};

/* ------------------------------------------------------------------ */
/* small helpers                                                       */
/* ------------------------------------------------------------------ */

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function svg(id, className = '') {
  return `<svg${className ? ` class="${className}"` : ''}><use href="#${id}"></use></svg>`;
}

function numberFromInput(value) {
  const cleaned = String(value ?? '').replace(/[₹,\s]/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/**
 * Speech engines often emit amounts as separated digits ("6 0 0 0") or with
 * stray spacing. Joining adjacent single digits keeps the rule parser honest
 * without changing the words the user actually said.
 */
function normalizeTranscript(text) {
  return String(text || '')
    .replace(/\b\d(?:\s+\d)+\b/g, (match) => match.replace(/\s+/g, ''))
    .replace(/\s+/g, ' ')
    .trim();
}

const READ_BACK_KEY = 'hs_readback';

function readBackSupported() {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance === 'function'
  );
}

function loadReadBackSetting() {
  try {
    state.readBack = window.localStorage.getItem(READ_BACK_KEY) === '1';
  } catch {
    state.readBack = false;
  }
}

function setReadBack(value) {
  state.readBack = Boolean(value);
  try {
    window.localStorage.setItem(READ_BACK_KEY, state.readBack ? '1' : '0');
  } catch {
    // private mode: keep the choice for this session only
  }
  const toggle = $('#read-back-toggle');
  if (toggle) toggle.checked = state.readBack;
  if (!state.readBack && readBackSupported()) window.speechSynthesis.cancel();
}

function speakText(text) {
  if (!state.readBack || !readBackSupported() || !text) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new window.SpeechSynthesisUtterance(String(text));
  utterance.lang = LANG_INFO[state.lang].voice;
  utterance.rate = 0.95;
  synth.speak(utterance);
}

function spokenSummary(saved) {
  const parts = saved.map((entry) => {
    let label = kindLabel(state.lang, entry.kind);
    if (entry.partyName) label += ` ${entry.partyName}`;
    else if (entry.kind === 'expense' && entry.category) {
      label += ` ${categoryLabel(state.lang, entry.category)}`;
    }
    return `${label} ${t(state.lang, 'spokenAmount', {
      amount: formatNumber(entry.amount),
    })}`;
  });
  return [t(state.lang, 'savedSummary', { n: saved.length }), ...parts].join('. ');
}

function isValidIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const [y, m, d] = String(value).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function signedMoney(amount) {
  const n = Number(amount) || 0;
  return `${n < 0 ? '−' : ''}${formatMoney(Math.abs(n))}`;
}

function initial(name) {
  return String(name || 'H').trim().slice(0, 1).toUpperCase();
}

function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.hidden = false;
  if (state.toastTimer) window.clearTimeout(state.toastTimer);
  state.toastTimer = window.setTimeout(() => {
    el.hidden = true;
  }, 2800);
}

function isUnauthorized(err) {
  return Boolean(err && (err.status === 401 || err.code === 'unauthorized'));
}

function handleSignedOut(err) {
  if (!isUnauthorized(err)) return false;
  state.user = null;
  closeAllOverlays();
  showAuth();
  toast(t(state.lang, 'loggedOut'));
  return true;
}

function authErrorKey(err) {
  const map = {
    invalid_credentials: 'errorInvalidCredentials',
    username_taken: 'errorUsernameTaken',
    weak_password: 'errorWeakPassword',
    invalid_username: 'errorInvalidUsername',
    missing_credentials: 'errorMissingCredentials',
    rate_limited: 'errorRateLimited',
    network_error: 'errorNetwork',
  };
  return map[err && err.code] || 'errorGeneric';
}

/** Turns an API/server failure into a short, friendly message key. */
function engineText(engine) {
  if (!engine) return '';
  if (engine.labelKey === 'builtInAnswers') return t(state.lang, 'builtInAnswers');
  if (engine.labelKey === 'engineAICorrected') {
    return t(state.lang, 'engineAICorrected', { model: engine.model || 'AI' });
  }
  if (engine.mode === 'ai') {
    return t(state.lang, 'engineAI', { model: engine.model || 'AI' });
  }
  if (engine.labelKey === 'engineDemoFallback') return t(state.lang, 'engineDemoFallback');
  return t(state.lang, 'engineDemo');
}

function engineClass(engine) {
  if (!engine) return '';
  if (engine.mode === 'ai') return ' ai';
  if (engine.labelKey === 'engineDemoFallback') return ' fallback';
  return '';
}

function setEnginePill(el, engine, compact = false) {
  if (!el) return;
  if (!engine) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  el.className = `engine-pill${compact ? ' compact' : ''}${engineClass(engine)}`;
  el.innerHTML = `<span class="dot"></span>${escapeHtml(engineText(engine))}`;
}

function currentEntryEngine() {
  if (state.entry && state.entry.draft && state.entry.draft.engine) {
    return state.entry.draft.engine;
  }
  return state.engine;
}

/* ------------------------------------------------------------------ */
/* screens, i18n                                                       */
/* ------------------------------------------------------------------ */

function showScreen(name) {
  $('#boot').hidden = name !== 'boot';
  $('#screen-language').hidden = name !== 'language';
  $('#screen-auth').hidden = name !== 'auth';
  $('#screen-app').hidden = name !== 'app';
}

function applyLang() {
  const lang = state.lang;
  document.documentElement.lang = lang;

  $$('[data-i18n]').forEach((el) => {
    el.textContent = t(lang, el.dataset.i18n);
  });
  $$('[data-i18n-placeholder]').forEach((el) => {
    el.setAttribute('placeholder', t(lang, el.dataset.i18nPlaceholder));
  });
  $$('[data-i18n-title]').forEach((el) => {
    el.setAttribute('title', t(lang, el.dataset.i18nTitle));
  });
  $$('[data-i18n-aria]').forEach((el) => {
    el.setAttribute('aria-label', t(lang, el.dataset.i18nAria));
  });

  $('#lang-chip-label').textContent = LANG_INFO[lang].short;
  $('#auth-lang-label').textContent = LANG_INFO[lang].native;
  $('#settings-btn').setAttribute('aria-label', t(lang, 'settings'));

  renderAuthMode();
  renderEngineLabels();
  renderLangSelections();
  renderVoiceControls();
  updateAskMicUI();
  if (state.undoIds.length && !$('#success-undo').hidden) {
    $('#success-undo').textContent = t(state.lang, 'undoSeconds', { n: state.undoSeconds });
  }

  if (state.user) {
    $('#settings-version').textContent = t(lang, 'version', {
      version: (state.config && state.config.version) || '1.0.0',
    });
  }
}

function renderEngineLabels() {
  setEnginePill($('#home-engine'), state.engine);
  setEnginePill($('#ask-engine'), { mode: 'builtin', labelKey: 'builtInAnswers' });
  setEnginePill($('#entry-engine'), currentEntryEngine(), true);
  const note = $('#auth-engine-note');
  const authEngine = (state.config && state.config.engine) || state.engine;
  note.textContent = engineText(authEngine);
  note.hidden = !authEngine;
  $('#settings-engine').textContent = engineText(state.engine);
}

function renderLangSelections() {
  $$('[data-set-lang]').forEach((el) => {
    el.classList.toggle('selected', el.dataset.setLang === state.lang);
  });
}

function renderAuthMode() {
  const login = state.authMode === 'login';
  $('#auth-title').textContent = t(state.lang, login ? 'welcomeBack' : 'createAccount');
  $('#auth-sub').textContent = t(state.lang, login ? 'loginSub' : 'signupSub');
  $('#auth-submit').textContent = t(state.lang, login ? 'login' : 'signup');
  $('#auth-switch-text').textContent = t(state.lang, login ? 'noAccount' : 'haveAccount');
  $('#auth-switch').textContent = t(state.lang, login ? 'signup' : 'login');
  $('#tab-login').classList.toggle('active', login);
  $('#tab-signup').classList.toggle('active', !login);
  $('#auth-password').setAttribute('autocomplete', login ? 'current-password' : 'new-password');
}

function renderVoiceControls() {
  if (!state.entry) return;
  const listening = Boolean(state.entry.recognizer);
  $('#voice-stop').textContent = t(state.lang, listening ? 'tapToStop' : 'voiceTryAgain');
  $('#voice-hint').textContent = t(state.lang, listening ? 'silenceHint' : 'voiceStartHint');
  if (listening) $('#voice-status').textContent = t(state.lang, 'listening');
  $('#voice-orb').classList.toggle('listening', listening);
  renderVoiceLanguage();
}

/** The mic uses the language chosen in Settings — no mid-speech switching. */
function renderVoiceLanguage() {
  const el = $('#voice-auto-lang');
  if (!el || !state.entry) return;
  el.textContent = t(state.lang, 'voiceAutoDetected', {
    language: LANG_INFO[state.entry.voiceLang].native,
  });
}

/* ------------------------------------------------------------------ */
/* language                                                           */
/* ------------------------------------------------------------------ */

function cycleLanguages() {
  const keys = Object.keys(LANG_INFO);
  const next = keys[(keys.indexOf(state.lang) + 1) % keys.length];
  return next;
}

async function changeLanguage(lang, { syncServer = false } = {}) {
  if (!LANG_INFO[lang] || lang === state.lang) return;
  state.lang = lang;
  state.langChosen = true;
  try {
    window.localStorage.setItem('hs_lang', lang);
  } catch {
    // storage may be disabled; the app still works for this session
  }
  applyLang();
  if (state.askRecognizer) stopAskMic();
  if (state.entry && !$('#entry-overlay').hidden) {
    state.entry.voiceLang = lang;
    state.entry.inputLang = lang;
    if (state.entry.recognizer) {
      state.entry.recognizer.destroy();
      state.entry.recognizer = null;
      startListening();
    } else {
      renderVoiceLanguage();
    }
  }
  if (syncServer && state.user) {
    try {
      const res = await api.setLang(lang);
      state.user = res.user || state.user;
      state.engine = res.engine || state.engine;
    } catch {
      // keep the local choice even if syncing fails
    }
  }
  refreshCurrentView();
  toast(t(lang, 'languageUpdated'));
}

async function chooseFirstLanguage(lang) {
  state.lang = lang;
  state.langChosen = true;
  try {
    window.localStorage.setItem('hs_lang', lang);
  } catch {
  }
  applyLang();
  await resumeSession();
}

/* ------------------------------------------------------------------ */
/* auth                                                               */
/* ------------------------------------------------------------------ */

function showAuth() {
  state.authMode = 'login';
  $('#auth-error').hidden = true;
  $('#auth-username').value = '';
  $('#auth-password').value = '';
  showScreen('auth');
  applyLang();
}

function showAuthError(key) {
  const el = $('#auth-error');
  el.textContent = t(state.lang, key);
  el.hidden = false;
}

async function submitAuth(event) {
  event.preventDefault();
  const username = $('#auth-username').value.trim();
  const password = $('#auth-password').value;
  const error = $('#auth-error');
  error.hidden = true;
  if (!username || !password) {
    showAuthError('errorMissingCredentials');
    return;
  }

  const button = $('#auth-submit');
  button.disabled = true;
  button.textContent = t(state.lang, 'loading');
  try {
    const result =
      state.authMode === 'login'
        ? await api.login(username, password)
        : await api.signup(username, password, state.lang);
    state.user = result.user;
    state.engine = result.engine || state.engine;
    if (result.user && LANG_INFO[result.user.lang]) {
      state.lang = result.user.lang;
      try {
        window.localStorage.setItem('hs_lang', state.lang);
      } catch {
      }
    }
    $('#auth-password').value = '';
    enterApp();
  } catch (err) {
    showAuthError(authErrorKey(err));
  } finally {
    button.disabled = false;
    renderAuthMode();
  }
}

async function resumeSession() {
  showScreen('boot');
  try {
    const me = await api.me();
    state.user = me.user;
    state.engine = me.engine || state.engine;
    if (me.user && LANG_INFO[me.user.lang]) {
      state.lang = me.user.lang;
      try {
        window.localStorage.setItem('hs_lang', state.lang);
      } catch {
      }
    }
    enterApp();
  } catch {
    showAuth();
  }
}

/* ------------------------------------------------------------------ */
/* app shell                                                          */
/* ------------------------------------------------------------------ */

function enterApp() {
  state.view = 'home';
  state.reportRange = 'today';
  state.home = null;
  state.demoActive = false;
  state.customers = [];
  state.customerQuery = '';
  state.currentCustomer = null;
  state.report = null;
  state.askMessages = [];
  $('#customer-search').value = '';
  showScreen('app');
  $('#avatar-initial').textContent = initial(state.user && state.user.username);
  $('#settings-avatar').textContent = initial(state.user && state.user.username);
  renderSettings();
  applyLang();
  switchView('home');
  loadCustomers().catch((err) => handleSignedOut(err));
}

function switchView(view) {
  if (!state.user) return;
  if (view !== 'ask') stopAskMic();
  state.view = view;
  $$('.view').forEach((el) => {
    const elView = el.dataset.view || el.id.replace(/^view-/, '');
    el.hidden = elView !== view;
  });
  $$('.bottom-nav button').forEach((el) => {
    el.classList.toggle('active', el.dataset.tab === view);
  });
  if (view === 'home') loadHome();
  if (view === 'ask') {
    renderAskExamples();
    renderAsk();
  }
  if (view === 'customers') loadCustomers();
  if (view === 'reports') loadReports();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function refreshCurrentView() {
  if (!state.user) return;
  renderSettings();
  renderAskExamples();
  if (state.entry && state.entry.draft && !$('#entry-overlay').hidden) {
    renderReview();
  }
  if (state.currentCustomer && !$('#customer-overlay').hidden) {
    renderCustomer(state.currentCustomer);
  }
  if (state.view === 'home') {
    if (state.home) renderHome();
    else loadHome();
  } else if (state.view === 'ask') {
    renderAsk();
  } else if (state.view === 'customers') {
    renderCustomers();
  } else if (state.view === 'reports') {
    if (state.report) renderReports();
    else loadReports();
  }
}

/* ------------------------------------------------------------------ */
/* home                                                               */
/* ------------------------------------------------------------------ */

function entryRow(entry, editable = false) {
  const date = formatDate(state.lang, entry.date, { year: false });
  const kind = entry.kind;
  let title = kindLabel(state.lang, kind);
  let meta = date;
  let amount = formatMoney(entry.amount);
  let amountClass = 'neutral';

  if (kind === 'sale') {
    if (entry.billCount) meta = `${t(state.lang, 'billCount', { n: entry.billCount })} · ${date}`;
    amountClass = 'plus';
  } else if (kind === 'payment') {
    if (entry.customerName || entry.partyName) title = entry.customerName || entry.partyName;
    meta = `${kindLabel(state.lang, 'payment')} · ${date}`;
    amount = `+${amount}`;
    amountClass = 'neutral';
  } else if (kind === 'credit') {
    if (entry.customerName || entry.partyName) title = entry.customerName || entry.partyName;
    meta = `${kindLabel(state.lang, 'credit')} · ${date}`;
    amountClass = 'out';
  } else if (kind === 'expense') {
    title = categoryLabel(state.lang, entry.category);
    meta = `${kindLabel(state.lang, 'expense')} · ${date}`;
    amount = `−${amount}`;
    amountClass = 'minus';
  }

  return `<div class="entry-row kind-${escapeHtml(kind)}${editable ? ' editable' : ''}">
    <span class="entry-icon">${svg(KIND_ICONS[kind] || 'i-info')}</span>
    <span class="entry-main">
      <span class="entry-title">${escapeHtml(title)}${
        entry.isDemo ? `<span class="demo-badge">${escapeHtml(t(state.lang, 'demoBadge'))}</span>` : ''
      }</span>
      <span class="entry-meta">${escapeHtml(meta)}</span>
    </span>
    <span class="entry-amount ${amountClass}">${escapeHtml(amount)}</span>
    ${
      editable
        ? `<span class="entry-actions">
            <button type="button" data-edit-entry="${entry.id}" aria-label="${escapeHtml(
              t(state.lang, 'editEntryTitle')
            )}">${escapeHtml(t(state.lang, 'editEntries'))}</button>
            <button type="button" class="danger" data-delete-entry="${entry.id}" aria-label="${escapeHtml(
              t(state.lang, 'delete')
            )}">${escapeHtml(t(state.lang, 'delete'))}</button>
          </span>`
        : ''
    }
  </div>`;
}

function renderEditableEntries(container, entries) {
  if (!container) return;
  if (!entries || !entries.length) {
    container.innerHTML = emptyState('noEntriesRange', 'noEntriesRange');
    return;
  }
  container.innerHTML = entries.map((entry) => entryRow(entry, true)).join('');
}

function emptyState(titleKey, subKey) {
  return `<div class="empty-state">${svg('i-books')}<strong>${escapeHtml(
    t(state.lang, titleKey)
  )}</strong><p>${escapeHtml(t(state.lang, subKey))}</p></div>`;
}

function renderEntries(container, entries, emptyTitleKey, emptySubKey) {
  if (!container) return;
  if (!entries || !entries.length) {
    container.innerHTML = emptyState(emptyTitleKey, emptySubKey);
    return;
  }
  container.innerHTML = entries.map(entryRow).join('');
}

function renderHome() {
  const data = state.home;
  if (!data || !state.user) return;

  $('#greeting-text').textContent = t(state.lang, greetingKey());
  $('#home-date').textContent = formatDateLong(state.lang, data.date);

  const salesSub = data.salesBills
    ? t(state.lang, 'billsSub', { n: data.salesBills })
    : data.salesCount
      ? t(state.lang, 'entriesCount', { n: data.salesCount })
      : '';
  const outstandingSub = data.customersOwed
    ? t(state.lang, 'customersOwedSub', { n: data.customersOwed })
    : '';
  const expensesSub = data.expensesCount
    ? t(state.lang, 'entriesCount', { n: data.expensesCount })
    : '';

  $('#stat-sales').textContent = formatMoney(data.sales);
  $('#stat-sales-sub').textContent = salesSub;
  $('#stat-outstanding').textContent = formatMoney(data.outstanding);
  $('#stat-outstanding-sub').textContent = outstandingSub;
  $('#stat-expenses').textContent = formatMoney(data.expenses);
  $('#stat-expenses-sub').textContent = expensesSub;
  $('#home-demo-banner').hidden = !state.demoActive;

  renderEntries($('#recent-list'), data.recent, 'noEntriesHome', 'noEntriesHomeSub');
  renderDayClose();
}

function formatClock(iso) {
  if (!iso) return '';
  const when = new Date(iso);
  if (Number.isNaN(when.getTime())) return '';
  return new Intl.DateTimeFormat(LANG_INFO[state.lang].locale, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(when);
}

function renderDayClose() {
  const button = $('#close-day-btn');
  if (!button) return;
  const data = state.dayClose;
  const summaryBox = $('#close-day-summary');
  const status = $('#close-day-status');
  const hint = $('#close-day-hint');

  button.disabled = false;
  button.textContent = t(state.lang, 'closeDayButton');

  if (!data || !data.closed || !data.summary) {
    status.textContent = '';
    hint.textContent = t(state.lang, 'closeDaySub');
    summaryBox.hidden = true;
    summaryBox.innerHTML = '';
    return;
  }

  const s = data.summary;
  hint.textContent = t(state.lang, 'closeDayDone');
  status.textContent = t(state.lang, 'closeDayClosedAt', { time: formatClock(data.closedAt) });
  const rows = [
    ['totalSales', formatMoney(s.sales)],
    ['totalPayments', formatMoney(s.payments)],
    ['totalExpenses', formatMoney(s.expenses)],
    ['totalCredit', formatMoney(s.creditGiven)],
    ['netCash', signedMoney(s.cashIn)],
  ];
  summaryBox.innerHTML =
    rows
      .map(
        ([labelKey, value]) =>
          `<div class="mini-row"><span class="name">${escapeHtml(
            t(state.lang, labelKey)
          )}</span><span class="amt">${escapeHtml(value)}</span></div>`
      )
      .join('') +
    `<p class="tiny-note">${escapeHtml(
      t(state.lang, 'closeDayEntries', { n: Number(s.entryCount) || 0 })
    )}</p>`;
  summaryBox.hidden = false;
}

async function loadDayClose() {
  try {
    state.dayClose = await api.dayClose(localIsoDate());
    renderDayClose();
  } catch (err) {
    if (!handleSignedOut(err)) renderDayClose();
  }
}

async function closeMyDay() {
  const button = $('#close-day-btn');
  if (!button || button.disabled) return;
  button.disabled = true;
  button.textContent = t(state.lang, 'closeDayClosing');
  try {
    state.dayClose = await api.closeDay(localIsoDate());
    renderDayClose();
    toast(t(state.lang, 'closeDayDone'));
    loadHome().catch((err) => handleSignedOut(err));
  } catch (err) {
    if (!handleSignedOut(err)) toast(t(state.lang, errorKeyFor(err)));
    renderDayClose();
  }
}

async function loadHome() {
  try {
    state.home = await api.home(localIsoDate());
    state.demoActive = Boolean(state.home.demoActive);
    renderHome();
    loadDayClose();
  } catch (err) {
    if (!handleSignedOut(err)) toast(t(state.lang, 'errorGeneric'));
  }
}

/* ------------------------------------------------------------------ */
/* ask                                                                */
/* ------------------------------------------------------------------ */

function askExamples() {
  return [
    t(state.lang, 'askExample1'),
    t(state.lang, 'askExample2'),
    t(state.lang, 'askExample3'),
  ];
}

function renderAskExamples() {
  $('#ask-examples').innerHTML = askExamples()
    .map(
      (text, index) =>
        `<button type="button" class="chip-btn" data-ask-example="${index}">${escapeHtml(
          text
        )}</button>`
    )
    .join('');
}

function askTransactionsHtml(message) {
  if (!Array.isArray(message.transactions)) return '';
  const title = `<div class="ask-tx-title">${escapeHtml(t(state.lang, 'askTransactions'))}</div>`;
  if (!message.transactions.length) {
    return `<div class="ask-tx">${title}<div class="ask-tx-row">${escapeHtml(
      t(state.lang, 'askNoData')
    )}</div></div>`;
  }
  return `<div class="ask-tx">${title}${message.transactions
    .map(
      (tx) => `<div class="ask-tx-row">
        <span>${escapeHtml(formatDate(state.lang, tx.date, { year: false }))}</span>
        <span>${escapeHtml(kindLabel(state.lang, tx.kind))}</span>
        <span>${escapeHtml(tx.customerName || t(state.lang, 'noName'))}</span>
        ${
          tx.isDemo
            ? `<span class="demo-badge">${escapeHtml(t(state.lang, 'demoBadge'))}</span>`
            : ''
        }
        <span class="amt">${escapeHtml(formatMoney(tx.amount))}</span>
      </div>`
    )
    .join('')}</div>`;
}

function renderAsk() {
  const chat = $('#ask-chat');
  if (!state.askMessages.length) {
    chat.innerHTML = `<div class="chat-empty">${svg('i-spark')}<strong>${escapeHtml(
      t(state.lang, 'askEmptyTitle')
    )}</strong><br>${escapeHtml(t(state.lang, 'askEmpty'))}</div>`;
    return;
  }
  chat.innerHTML = state.askMessages
    .map(
      (msg) =>
        `<div class="chat-msg ${msg.role === 'user' ? 'user' : 'bot'}"><div class="bubble">${escapeHtml(
          msg.text
        )}${msg.role === 'bot' ? askTransactionsHtml(msg) : ''}</div></div>`
    )
    .join('');
  chat.scrollTop = chat.scrollHeight;
}

async function submitAsk(text) {
  const question = String(text || '').trim();
  if (!question || state.askBusy) return;
  state.askBusy = true;
  $('#ask-input').value = '';
  state.askMessages.push({ role: 'user', text: question });
  renderAsk();

  const chat = $('#ask-chat');
  const thinking = document.createElement('div');
  thinking.className = 'chat-msg bot';
  thinking.innerHTML = `<div class="bubble thinking">${escapeHtml(
    t(state.lang, 'askThinking')
  )}</div>`;
  chat.appendChild(thinking);
  chat.scrollTop = chat.scrollHeight;

  try {
    const result = await api.ask(question, state.lang, localIsoDate());
    state.askMessages.push({
      role: 'bot',
      text: result.answer || t(state.lang, 'errorGeneric'),
      transactions: result.transactions || [],
    });
  } catch (err) {
    if (handleSignedOut(err)) return;
    state.askMessages.push({ role: 'bot', text: t(state.lang, errorKeyFor(err)) });
  } finally {
    thinking.remove();
    state.askBusy = false;
    renderAsk();
  }
}

function updateAskMicUI() {
  const button = $('#ask-mic-btn');
  if (!button) return;
  const listening = Boolean(state.askRecognizer);
  button.classList.toggle('listening', listening);
  button.setAttribute('aria-label', t(state.lang, listening ? 'tapToStop' : 'askMic'));
}

function stopAskMic() {
  if (!state.askRecognizer) return;
  state.askRecognizer.destroy();
  state.askRecognizer = null;
  updateAskMicUI();
}

function toggleAskMic() {
  if (!voiceSupported()) {
    toast(t(state.lang, 'voiceUnsupported'));
    $('#ask-input').focus();
    return;
  }
  if (state.askRecognizer) {
    state.askRecognizer.stop('manual');
    return;
  }

  const input = $('#ask-input');
  state.askTranscript = '';
  input.value = '';
  input.focus();

  const recognizer = createRecognizer({
    lang: LANG_INFO[state.lang].voice,
    onTranscript: (finalText, interimText) => {
      state.askTranscript = `${finalText} ${interimText}`.replace(/\s+/g, ' ').trim();
      input.value = state.askTranscript;
    },
    onState: () => updateAskMicUI(),
    onEnd: ({ text, reason }) => {
      state.askRecognizer = null;
      updateAskMicUI();
      if (reason === 'unsupported') {
        toast(t(state.lang, 'voiceUnsupported'));
        input.focus();
        return;
      }
      if (reason === 'denied') {
        toast(t(state.lang, 'voiceDenied'));
        input.focus();
        return;
      }
      if (reason === 'error') {
        toast(t(state.lang, 'voiceError'));
        input.focus();
        return;
      }
      const question = String(text || '').trim();
      if (question) submitAsk(question);
      else toast(t(state.lang, 'voiceNoSpeech'));
    },
  });
  state.askRecognizer = recognizer;
  updateAskMicUI();
  recognizer.start();
}

/* ------------------------------------------------------------------ */
/* customers                                                          */
/* ------------------------------------------------------------------ */

async function loadCustomers() {
  try {
    const data = await api.customers();
    state.customers = data.customers || [];
    renderCustomers();
  } catch (err) {
    if (!handleSignedOut(err)) toast(t(state.lang, 'errorGeneric'));
  }
}

function renderCustomers() {
  const query = state.customerQuery.trim().toLocaleLowerCase();
  const list = query
    ? state.customers.filter((c) => c.name.toLocaleLowerCase().includes(query))
    : state.customers;
  const total = state.customers.reduce((sum, c) => sum + Math.max(0, c.outstanding || 0), 0);
  const owed = state.customers.filter((c) => (c.outstanding || 0) > 0).length;

  $('#customers-total').textContent = formatMoney(total);
  $('#customers-count').textContent = owed ? t(state.lang, 'customerCountText', { n: owed }) : '';

  const container = $('#customers-list');
  if (!list.length) {
    container.innerHTML = `<div class="empty-state">${svg('i-users')}<strong>${escapeHtml(
      t(state.lang, query ? 'noMatchingCustomers' : 'noCustomers')
    )}</strong><p>${escapeHtml(t(state.lang, 'noCustomersSub'))}</p></div>`;
    return;
  }

  container.innerHTML = list
    .map((c) => {
      const settled = (c.outstanding || 0) <= 0;
      const meta = c.lastOn
        ? t(state.lang, 'lastActivity', { date: formatDate(state.lang, c.lastOn, { year: false }) })
        : t(state.lang, 'customer', {});
      return `<button type="button" class="customer-row" data-customer-id="${c.id}">
        <span class="customer-avatar">${escapeHtml(initial(c.name))}</span>
        <span class="customer-info">
          <span class="customer-name">${escapeHtml(c.name)}</span>
          <span class="customer-meta">${escapeHtml(meta)}</span>
        </span>
        <span class="customer-balance${settled ? ' settled' : ''}">
          <strong>${escapeHtml(formatMoney(c.outstanding || 0))}</strong>
          <span>${escapeHtml(t(state.lang, settled ? 'settled' : 'owes'))}</span>
        </span>
      </button>`;
    })
    .join('');
}

function overlayOpen(el) {
  el.hidden = false;
  syncScrollLock();
}

function closeOverlay(el) {
  el.hidden = true;
  syncScrollLock();
}

function syncScrollLock() {
  const any = ['#entry-overlay', '#settings-overlay', '#customer-overlay', '#edit-overlay'].some(
    (selector) => !$(selector).hidden
  );
  document.body.classList.toggle('sheet-open', any);
}

function closeAllOverlays() {
  if (state.entry && state.entry.recognizer) {
    state.entry.recognizer.destroy();
    state.entry.recognizer = null;
  }
  ['#entry-overlay', '#settings-overlay', '#customer-overlay', '#edit-overlay'].forEach(
    (selector) => {
      $(selector).hidden = true;
    }
  );
  syncScrollLock();
}

async function openCustomer(id) {
  overlayOpen($('#customer-overlay'));
  $('#customer-body').innerHTML = `<p class="tiny-note">${escapeHtml(t(state.lang, 'loading'))}</p>`;
  try {
    const result = await api.customer(id);
    state.currentCustomer = result.customer;
    renderCustomer(result.customer);
  } catch (err) {
    if (handleSignedOut(err)) return;
    closeOverlay($('#customer-overlay'));
    toast(t(state.lang, 'errorGeneric'));
  }
}

function renderCustomer(customer) {
  if (!customer) return;
  state.currentCustomer = customer;
  $('#customer-title').textContent = customer.name;
  const settled = (customer.outstanding || 0) <= 0;
  const entriesHtml = (customer.entries || []).length
    ? `<div class="entry-list">${customer.entries.map(entryRow).join('')}</div>`
    : `<div class="empty-state"><p>${escapeHtml(t(state.lang, 'noCustomerEntries'))}</p></div>`;

  $('#customer-body').innerHTML = `
    <div class="customer-hero">
      <span class="banner-label">${escapeHtml(t(state.lang, 'outstandingLabel'))}</span>
      <div class="big-amount ${settled ? 'settled' : 'owed'}">${escapeHtml(
        formatMoney(customer.outstanding || 0)
      )}</div>
      <div class="customer-stats">
        <div><span>${escapeHtml(t(state.lang, 'creditGiven'))}</span><strong>${escapeHtml(
          formatMoney(customer.credit || 0)
        )}</strong></div>
        <div><span>${escapeHtml(t(state.lang, 'paymentsReceived'))}</span><strong>${escapeHtml(
          formatMoney(customer.paid || 0)
        )}</strong></div>
      </div>
    </div>
    <h3 class="customer-section-title">${escapeHtml(t(state.lang, 'recordPayment'))}</h3>
    <form id="payment-form" class="payment-form">
      <label>${escapeHtml(t(state.lang, 'paymentAmount'))}
        <input id="payment-amount" class="payment-input" type="number" min="0.01" step="0.01" inputmode="decimal" required />
      </label>
      <label>${escapeHtml(t(state.lang, 'paymentDate'))}
        <input id="payment-date" class="payment-date" type="date" value="${localIsoDate()}" required />
      </label>
      <button class="btn primary" type="submit">${escapeHtml(t(state.lang, 'savePayment'))}</button>
    </form>
    <h3 class="customer-section-title">${escapeHtml(t(state.lang, 'customerLedger'))}</h3>
    ${entriesHtml}
  `;
}

async function submitPayment(event) {
  event.preventDefault();
  const customer = state.currentCustomer;
  if (!customer) return;
  const amount = numberFromInput($('#payment-amount').value);
  const date = $('#payment-date').value;
  if (!amount || amount <= 0) {
    toast(t(state.lang, 'errorAmount'));
    return;
  }
  if (!isValidIsoDate(date)) {
    toast(t(state.lang, 'errorGeneric'));
    return;
  }
  const button = $('#payment-form button[type="submit"]');
  button.disabled = true;
  try {
    const result = await api.addPayment(customer.id, amount, date, '');
    state.currentCustomer = result.customer;
    renderCustomer(result.customer);
    toast(t(state.lang, 'paymentSaved'));
    loadCustomers().catch((err) => handleSignedOut(err));
    loadHome().catch((err) => handleSignedOut(err));
  } catch (err) {
    if (!handleSignedOut(err)) toast(t(state.lang, errorKeyFor(err)));
  } finally {
    const again = $('#payment-form button[type="submit"]');
    if (again) again.disabled = false;
  }
}

/* ------------------------------------------------------------------ */
/* edit / delete / undo                                               */
/* ------------------------------------------------------------------ */

function openEditEntry(entry) {
  state.editEntry = entry;
  $('#edit-amount').value = entry.amount;
  $('#edit-date').value = entry.date;
  $('#edit-note').value = entry.note || '';
  $('#edit-customer').value = entry.partyName || '';
  $('#edit-customer-field').hidden = !(entry.kind === 'credit' || entry.kind === 'payment');
  $('#edit-category-field').hidden = entry.kind !== 'expense';
  $('#edit-category').innerHTML = (state.config?.categories || CATEGORY_KEYS)
    .map(
      (key) =>
        `<option value="${key}"${
          key === (entry.category || 'other') ? ' selected' : ''
        }>${escapeHtml(categoryLabel(state.lang, key))}</option>`
    )
    .join('');
  $('#edit-error').hidden = true;
  $('#edit-save').textContent = t(state.lang, 'save');
  $('#edit-cancel').textContent = t(state.lang, 'cancel');
  overlayOpen($('#edit-overlay'));
  $('#edit-amount').focus();
}

function closeEditEntry() {
  state.editEntry = null;
  closeOverlay($('#edit-overlay'));
}

async function saveEditEntry(event) {
  event.preventDefault();
  const entry = state.editEntry;
  if (!entry) return;
  const amount = numberFromInput($('#edit-amount').value);
  const date = $('#edit-date').value;
  const partyName = $('#edit-customer').value.trim();
  const error = $('#edit-error');
  error.hidden = true;

  if (!amount || amount <= 0) {
    error.textContent = t(state.lang, 'errorAmount');
    error.hidden = false;
    return;
  }
  if (!isValidIsoDate(date)) {
    error.textContent = t(state.lang, 'errorGeneric');
    error.hidden = false;
    return;
  }
  if (entry.kind === 'credit' && !partyName) {
    error.textContent = t(state.lang, 'errorCustomer');
    error.hidden = false;
    return;
  }

  const button = $('#edit-save');
  button.disabled = true;
  try {
    await api.updateEntry(entry.id, {
      amount,
      date,
      partyName: entry.kind === 'credit' || entry.kind === 'payment' ? partyName : null,
      category: entry.kind === 'expense' ? $('#edit-category').value : null,
      note: $('#edit-note').value.trim(),
    });
    closeEditEntry();
    toast(t(state.lang, 'entryUpdated'));
    loadReports().catch((err) => handleSignedOut(err));
    loadHome().catch((err) => handleSignedOut(err));
    loadCustomers().catch((err) => handleSignedOut(err));
  } catch (err) {
    if (handleSignedOut(err)) return;
    error.textContent = t(state.lang, errorKeyFor(err));
    error.hidden = false;
  } finally {
    button.disabled = false;
  }
}

async function deleteSavedEntry(id) {
  if (!window.confirm(t(state.lang, 'confirmDelete'))) return;
  try {
    await api.deleteEntry(id);
    toast(t(state.lang, 'entryDeleted'));
    loadReports().catch((err) => handleSignedOut(err));
    loadHome().catch((err) => handleSignedOut(err));
    loadCustomers().catch((err) => handleSignedOut(err));
  } catch (err) {
    if (!handleSignedOut(err)) toast(t(state.lang, errorKeyFor(err)));
  }
}

function stopUndoTimer() {
  if (state.undoTimer) window.clearInterval(state.undoTimer);
  state.undoTimer = null;
  state.undoIds = [];
}

function startUndoTimer(ids) {
  stopUndoTimer();
  state.undoIds = ids;
  const button = $('#success-undo');
  if (!ids.length) {
    button.hidden = true;
    return;
  }
  state.undoSeconds = 10;
  button.hidden = false;
  button.textContent = t(state.lang, 'undoSeconds', { n: state.undoSeconds });
  state.undoTimer = window.setInterval(() => {
    state.undoSeconds -= 1;
    if (state.undoSeconds <= 0) {
      stopUndoTimer();
      button.hidden = true;
      return;
    }
    button.textContent = t(state.lang, 'undoSeconds', { n: state.undoSeconds });
  }, 1000);
}

async function undoSave() {
  const ids = state.undoIds.slice();
  if (!ids.length) return;
  stopUndoTimer();
  const button = $('#success-undo');
  button.hidden = true;
  try {
    await api.undoEntries(ids, localIsoDate());
    closeEntry();
    toast(t(state.lang, 'entryDeleted'));
    loadHome().catch((err) => handleSignedOut(err));
    loadCustomers().catch((err) => handleSignedOut(err));
    loadReports().catch((err) => handleSignedOut(err));
  } catch (err) {
    if (!handleSignedOut(err)) toast(t(state.lang, errorKeyFor(err)));
  }
}

/* ------------------------------------------------------------------ */
/* reports                                                            */
/* ------------------------------------------------------------------ */

function setRange(range) {
  state.reportRange = range;
  $$('#range-tabs button').forEach((el) => {
    el.classList.toggle('active', el.dataset.range === range);
  });
}

async function loadReports() {
  try {
    state.report = await api.reports(state.reportRange, localIsoDate());
    renderReports();
  } catch (err) {
    if (!handleSignedOut(err)) toast(t(state.lang, 'errorGeneric'));
  }
}

function reportStat(className, icon, labelKey, value, sub = '') {
  return `<div class="report-stat ${className}">
    <span class="label">${svg(icon)}${escapeHtml(t(state.lang, labelKey))}</span>
    <strong>${escapeHtml(value)}</strong>
    ${sub ? `<span class="sub">${escapeHtml(sub)}</span>` : ''}
  </div>`;
}

function renderReports() {
  const report = state.report;
  if (!report) return;

  const bills = report.salesBills ? t(state.lang, 'billCount', { n: report.salesBills }) : '';
  $('#report-summary').innerHTML = [
    reportStat('sales', 'i-sale', 'totalSales', formatMoney(report.sales), bills),
    reportStat('payments', 'i-payment', 'totalPayments', formatMoney(report.payments)),
    reportStat('credit', 'i-credit', 'totalCredit', formatMoney(report.credit)),
    reportStat('expenses', 'i-expense', 'totalExpenses', formatMoney(report.expenses)),
    reportStat(
      'cash',
      'i-wallet',
      'netCash',
      signedMoney(report.cashIn),
      t(state.lang, 'netCashSub')
    ),
  ].join('');

  $('#trend-range').textContent = `${formatDate(state.lang, report.from, {
    year: false,
  })} – ${formatDate(state.lang, report.to, { year: false })}`;
  renderInsights(report);
  renderTrend(report.daily || []);
  renderBreakdown(report.categories || []);

  const owed = (report.customers || []).filter((c) => (c.outstanding || 0) > 0);
  $('#report-outstanding-list').innerHTML = owed.length
    ? owed
        .map(
          (c) =>
            `<div class="mini-row"><span class="name">${escapeHtml(
              c.name
            )}</span><span class="amt">${escapeHtml(formatMoney(c.outstanding))}</span></div>`
        )
        .join('')
    : `<p class="tiny-note">${escapeHtml(t(state.lang, 'settled'))}</p>`;

  renderEditableEntries($('#report-entries'), report.entries);

  updateExportLinks();
}

function updateExportLinks() {
  const query = `?range=${encodeURIComponent(state.reportRange)}&date=${encodeURIComponent(
    localIsoDate()
  )}&format=${state.exportFormat}`;
  for (const kind of ['sales', 'udhaar', 'all']) {
    const link = $(`#export-${kind}`);
    if (link) link.href = `/api/export/${kind}${query}`;
  }
}

function renderTrend(daily) {
  const container = $('#trend-chart');
  const max = daily.reduce(
    (m, d) => Math.max(m, Number(d.sales) || 0, Number(d.expenses) || 0),
    0
  );
  if (!daily.length || max <= 0) {
    container.innerHTML = `<div class="empty-state"><p>${escapeHtml(
      t(state.lang, 'noTrend')
    )}</p></div>`;
    return;
  }
  const labelEvery = daily.length > 8 ? Math.ceil(daily.length / 6) : 1;
  const height = (value) => (value > 0 ? Math.max(4, Math.round((value / max) * 100)) : 0);

  container.innerHTML =
    daily
      .map((d, index) => {
        const label =
          index % labelEvery === 0 || index === daily.length - 1
            ? formatMonthDay(state.lang, d.date)
            : '';
        return `<div class="trend-col">
          <div class="trend-pair">
            <div class="trend-bar sales" style="height:${height(d.sales)}%" title="${escapeHtml(
              formatMoney(d.sales)
            )}"></div>
            <div class="trend-bar expenses" style="height:${height(
              d.expenses
            )}%" title="${escapeHtml(formatMoney(d.expenses))}"></div>
          </div>
          <span class="trend-label">${escapeHtml(label)}</span>
        </div>`;
      })
      .join('') +
    `<div class="legend" style="width:100%"><span><i class="s"></i>${escapeHtml(
      t(state.lang, 'kindSale')
    )}</span><span><i class="e"></i>${escapeHtml(t(state.lang, 'kindExpense'))}</span></div>`;
}

const CHART_COLORS = [
  '#e8890c', '#11795a', '#28365d', '#c94b45', '#0f766e',
  '#a96908', '#7c5cbf', '#d69a2d', '#b5651d', '#3f7cac',
];

function renderDonut(categories) {
  const container = $('#expense-donut');
  if (!container) return;
  if (!categories.length) {
    container.innerHTML = '';
    return;
  }
  const total = categories.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
  if (total <= 0) {
    container.innerHTML = '';
    return;
  }
  let start = 0;
  const segments = [];
  const legend = [];
  categories.forEach((c, index) => {
    const amount = Number(c.amount) || 0;
    const percent = (amount / total) * 100;
    const color = CHART_COLORS[index % CHART_COLORS.length];
    segments.push(`${color} ${start}% ${start + percent}%`);
    start += percent;
    legend.push(
      `<div class="donut-legend-row">
        <span class="donut-dot" style="background:${color}"></span>
        <span class="label">${escapeHtml(categoryLabel(state.lang, c.category))}</span>
        <span class="pct">${Math.round(percent)}%</span>
      </div>`
    );
  });
  container.innerHTML = `
    <div class="donut-chart" style="background:conic-gradient(${segments.join(',')})">
      <span class="donut-center">${escapeHtml(formatMoney(total))}</span>
    </div>
    <div class="donut-legend">${legend.join('')}</div>
  `;
}

function renderInsights(report) {
  const container = $('#report-insights');
  if (!container) return;
  const daily = report.daily || [];
  const lines = [];

  const hasData =
    Number(report.sales) > 0 ||
    Number(report.payments) > 0 ||
    Number(report.expenses) > 0 ||
    Number(report.credit) > 0;

  if (!hasData) {
    container.innerHTML = `<p class="tiny-note">${escapeHtml(
      t(state.lang, 'insightNoData')
    )}</p>`;
    return;
  }

  const best = daily.reduce(
    (top, day) => (Number(day.sales) > Number(top.sales) ? day : top),
    { date: null, sales: 0 }
  );
  if (best.date && Number(best.sales) > 0) {
    lines.push(
      t(state.lang, 'insightBestDay', {
        date: formatDate(state.lang, best.date, { year: false }),
        amount: formatMoney(best.sales),
      })
    );
  }

  const start = new Date(`${report.from}T00:00:00Z`);
  const end = new Date(`${report.to}T00:00:00Z`);
  const dayCount = Math.max(1, Math.round((end - start) / 86400000) + 1);
  if (Number(report.sales) > 0) {
    lines.push(
      t(state.lang, 'insightAverageDay', {
        amount: formatMoney(Math.round((Number(report.sales) / dayCount) * 100) / 100),
      })
    );
  }

  const firstCategory = (report.categories || [])[0];
  if (firstCategory && Number(firstCategory.amount) > 0 && Number(report.expenses) > 0) {
    const percent = Math.round((Number(firstCategory.amount) / Number(report.expenses)) * 100);
    lines.push(
      t(state.lang, 'insightTopExpense', {
        category: categoryLabel(state.lang, firstCategory.category),
        amount: formatMoney(firstCategory.amount),
        percent,
      })
    );
  }

  if (Number(report.credit) > 0) {
    lines.push(
      t(state.lang, 'insightCreditGiven', { amount: formatMoney(report.credit) })
    );
  }

  container.innerHTML = lines
    .map(
      (line) =>
        `<div class="insight-row">${svg('i-spark')}<span>${escapeHtml(line)}</span></div>`
    )
    .join('');
}

function renderBreakdown(categories) {
  const container = $('#expense-breakdown');
  renderDonut(categories);
  if (!categories.length) {
    container.innerHTML = `<div class="empty-state"><p>${escapeHtml(
      t(state.lang, 'noExpenses')
    )}</p></div>`;
    return;
  }
  const total = categories.reduce((sum, c) => sum + (Number(c.amount) || 0), 0) || 1;
  container.innerHTML = categories
    .map((c, index) => {
      const amount = Number(c.amount) || 0;
      const percent = Math.round((amount / total) * 100);
      const color = CHART_COLORS[index % CHART_COLORS.length];
      return `<div class="breakdown-row">
        <span class="breakdown-label">${escapeHtml(categoryLabel(state.lang, c.category))}</span>
        <span class="bar-track"><span class="bar-fill" style="width:${percent}%;background:${color}"></span></span>
        <span class="breakdown-value">${escapeHtml(formatMoney(amount))} · ${percent}%</span>
      </div>`;
    })
    .join('');
}

/* ------------------------------------------------------------------ */
/* settings                                                           */
/* ------------------------------------------------------------------ */

function renderSettings() {
  if (!state.user) return;
  const name = state.user.username || '';
  $('#settings-username').textContent = name;
  $('#settings-avatar').textContent = initial(name);
  $('#avatar-initial').textContent = initial(name);
  $('#settings-engine').textContent = engineText(state.engine);
  $('#settings-demo-banner').hidden = !state.demoActive;
  $('#load-demo').hidden = state.demoActive;
  $('#remove-demo').hidden = !state.demoActive;
  $('#settings-version').textContent = t(state.lang, 'version', {
    version: (state.config && state.config.version) || '1.0.0',
  });
  const readBackBlock = $('#read-back-block');
  const readBackToggle = $('#read-back-toggle');
  if (readBackBlock) readBackBlock.hidden = !readBackSupported();
  if (readBackToggle) readBackToggle.checked = state.readBack;
  renderLangSelections();
}

function openSettings() {
  renderSettings();
  overlayOpen($('#settings-overlay'));
  $('#settings-close').focus();
}

async function loadDemoData() {
  try {
    const result = await api.loadDemo();
    state.demoActive = true;
    if (result.summary) {
      state.home = result.summary;
      renderHome();
    }
    renderSettings();
    toast(t(state.lang, result.alreadyLoaded ? 'demoDataOn' : 'demoLoaded'));
    loadCustomers().catch((err) => handleSignedOut(err));
    if (state.view === 'reports') loadReports().catch((err) => handleSignedOut(err));
  } catch (err) {
    if (!handleSignedOut(err)) toast(t(state.lang, 'errorGeneric'));
  }
}

async function removeDemoData() {
  if (!window.confirm(t(state.lang, 'confirmDelete'))) return;
  try {
    const result = await api.removeDemo();
    state.demoActive = false;
    if (result.summary) {
      state.home = result.summary;
      renderHome();
    }
    renderSettings();
    toast(t(state.lang, 'demoRemoved'));
    loadCustomers().catch((err) => handleSignedOut(err));
    if (state.view === 'reports') loadReports().catch((err) => handleSignedOut(err));
  } catch (err) {
    if (!handleSignedOut(err)) toast(t(state.lang, 'errorGeneric'));
  }
}

async function logout() {
  if (!window.confirm(t(state.lang, 'logoutConfirm'))) return;
  try {
    await api.logout();
  } catch {
    // clear locally even if the request failed
  }
  state.user = null;
  state.home = null;
  state.report = null;
  state.customers = [];
  state.currentCustomer = null;
  state.askMessages = [];
  state.dayClose = null;
  closeAllOverlays();
  showAuth();
  toast(t(state.lang, 'loggedOut'));
}

/* ------------------------------------------------------------------ */
/* entry flow                                                         */
/* ------------------------------------------------------------------ */

function showStage(name) {
  ['voice', 'text', 'loading', 'review', 'success'].forEach((stage) => {
    $(`#stage-${stage}`).hidden = stage !== name;
  });
  const stageEl = $(`#stage-${name}`);
  if (stageEl) stageEl.scrollTop = 0;
}

function newEntryState() {
  return {
    draft: null,
    editing: false,
    text: '',
    voiceLang: state.lang,
    inputLang: state.lang,
    recognizer: null,
    commandRecognizer: null,
    saved: null,
    saving: false,
    requestId: '',
    stage: null,
  };
}

function newRequestId() {
  if (window.crypto && typeof window.crypto.randomUUID === 'function') {
    return window.crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

function openEntry(mode = 'voice') {
  state.entry = newEntryState();
  $('#entry-sheet-title').textContent = t(state.lang, 'newEntry');
  $('#dictation-input').value = '';
  $('#wispr-help').hidden = true;
  renderEngineLabels();
  overlayOpen($('#entry-overlay'));
  renderLangSelections();
  if (mode === 'text' || !voiceSupported()) {
    if (mode !== 'text') {
      showTextStage({ noticeKey: 'voiceUnsupported', helpKey: 'voiceUnsupportedHelp' });
    } else {
      showTextStage();
    }
  } else {
    startVoiceStage();
  }
}

function closeEntry() {
  stopUndoTimer();
  stopReviewCommand();
  if (readBackSupported()) window.speechSynthesis.cancel();
  if (!state.entry) return;
  if (state.entry.recognizer) {
    state.entry.recognizer.destroy();
    state.entry.recognizer = null;
  }
  closeOverlay($('#entry-overlay'));
}

function resetEntryAnother() {
  stopReviewCommand();
  const saved = state.entry && state.entry.draft ? state.entry.draft.engine : null;
  state.entry = newEntryState();
  $('#entry-sheet-title').textContent = t(state.lang, 'newEntry');
  renderEngineLabels();
  if (!voiceSupported()) {
    showTextStage({ noticeKey: 'voiceUnsupported', helpKey: 'voiceUnsupportedHelp' });
  } else {
    startVoiceStage();
  }
  void saved;
}

function startVoiceStage() {
  if (!state.entry) return;
  state.entry.stage = 'voice';
  showStage('voice');
  renderLangSelections();
  $('#voice-transcript').innerHTML = '';
  $('#voice-status').textContent = t(state.lang, 'voiceStartHint');
  $('#voice-hint').textContent = t(state.lang, 'silenceHint');
  $('#voice-orb').classList.remove('listening');
  $('#voice-stop').textContent = t(state.lang, 'startListening');
  if (!voiceSupported()) {
    showTextStage({ noticeKey: 'voiceUnsupported', helpKey: 'voiceUnsupportedHelp' });
    return;
  }
  startListening();
}

function renderTranscript(finalText, interimText) {
  const final = String(finalText || '').trim();
  const interim = String(interimText || '').trim();
  const el = $('#voice-transcript');
  if (!final && !interim) {
    el.innerHTML = '';
  } else {
    el.innerHTML =
      escapeHtml(final) +
      (interim ? ` <span class="interim">${escapeHtml(interim)}</span>` : '');
  }
  if (state.entry) {
    state.entry.text = `${final} ${interim}`.replace(/\s+/g, ' ').trim();
  }
}

function startListening() {
  if (!state.entry || !voiceSupported()) return;
  if (state.entry.recognizer) state.entry.recognizer.destroy();

  state.entry.stage = 'voice';
  $('#voice-transcript').innerHTML = '';
  $('#voice-status').textContent = t(state.lang, 'listening');
  $('#voice-hint').textContent = t(state.lang, 'silenceHint');
  renderVoiceLanguage();
  $('#voice-orb').classList.add('listening');
  $('#voice-stop').textContent = t(state.lang, 'tapToStop');

  const recognizer = createRecognizer({
    lang: LANG_INFO[state.entry.voiceLang].voice,
    onTranscript: (finalText, interimText) => renderTranscript(finalText, interimText),
    onState: (status) => {
      $('#voice-orb').classList.toggle('listening', status === 'listening');
      if (status === 'stopped') $('#voice-stop').textContent = t(state.lang, 'voiceTryAgain');
    },
    onEnd: ({ text, reason }) => handleVoiceEnd(text, reason),
  });
  state.entry.recognizer = recognizer;
  recognizer.start();
}

function handleVoiceEnd(text, reason) {
  if (!state.entry) return;
  state.entry.recognizer = null;
  $('#voice-orb').classList.remove('listening');
  $('#voice-stop').textContent = t(state.lang, 'voiceTryAgain');

  if (reason === 'unsupported') {
    showTextStage({ noticeKey: 'voiceUnsupported', helpKey: 'voiceUnsupportedHelp' });
    return;
  }
  if (reason === 'denied') {
    showTextStage({ noticeKey: 'voiceDenied', helpKey: 'voiceDeniedHelp' });
    return;
  }
  const clean = String(text || '').trim();
  if (clean) {
    state.entry.text = clean;
    state.entry.source = 'voice';
    parseEntry(clean, state.entry.voiceLang);
    return;
  }
  $('#voice-status').textContent = t(state.lang, reason === 'error' ? 'voiceError' : 'voiceNoSpeech');
  $('#voice-hint').textContent = t(state.lang, 'voiceStartHint');
}

function toggleListening() {
  if (!state.entry) return;
  if (state.entry.recognizer) {
    state.entry.recognizer.stop('manual');
  } else {
    startListening();
  }
}

function stopReviewCommand() {
  const recognizer = state.entry && state.entry.commandRecognizer;
  if (!recognizer) return;
  state.entry.commandRecognizer = null;
  recognizer.destroy();
  const button = $('#review-mic');
  if (button) {
    button.classList.remove('listening');
    button.textContent = t(state.lang, 'speakCommands');
  }
  const status = $('#review-mic-status');
  if (status) status.hidden = true;
}

function startReviewCommand() {
  if (!state.entry || !state.entry.draft || state.entry.stage !== 'review') return;
  if (!voiceSupported()) {
    toast(t(state.lang, 'voiceUnsupported'));
    return;
  }
  if (state.entry.commandRecognizer) {
    stopReviewCommand();
    return;
  }

  const button = $('#review-mic');
  const status = $('#review-mic-status');
  button.classList.add('listening');
  button.textContent = t(state.lang, 'tapToStop');
  status.hidden = false;
  status.textContent = t(state.lang, 'commandListening');

  const recognizer = createRecognizer({
    lang: LANG_INFO[state.entry.draft.lang || state.lang].voice,
    onTranscript: (finalText, interimText) => {
      const heard = `${finalText} ${interimText}`.trim();
      if (heard) status.textContent = heard;
    },
    onState: () => {},
    onEnd: ({ text, reason }) => {
      const entry = state.entry;
      if (entry) entry.commandRecognizer = null;
      const mic = $('#review-mic');
      if (mic) {
        mic.classList.remove('listening');
        mic.textContent = t(state.lang, 'speakCommands');
      }
      const hint = $('#review-mic-status');
      if (hint) hint.hidden = true;
      if (!entry || entry.stage !== 'review') return;
      if (reason === 'unsupported') {
        toast(t(state.lang, 'voiceUnsupported'));
        return;
      }
      if (reason === 'denied') {
        toast(t(state.lang, 'voiceDenied'));
        return;
      }
      if (reason === 'error') {
        toast(t(state.lang, 'voiceError'));
        return;
      }
      const command = commandFromText(text);
      if (!command) {
        if (reason !== 'manual' || String(text || '').trim()) {
          toast(t(state.lang, 'commandNotUnderstood'));
        }
        return;
      }
      if (command === 'save') {
        saveEntries();
      } else if (command === 'edit') {
        toggleEntryEditing();
      } else if (command === 'cancel') {
        closeEntry();
      }
    },
  });
  state.entry.commandRecognizer = recognizer;
  recognizer.start();
}

function toggleEntryEditing() {
  if (!state.entry || !state.entry.draft) return;
  stopReviewCommand();
  state.entry.editing = !state.entry.editing;
  ensureLocalQuestions();
  renderReview();
}

function textExamples() {
  const short = {
    en: 'Aaj bikri 6000, bijli 1500',
    hi: 'आज बिक्री 6000, बिजली 1500',
    mr: 'आज विक्री 6000, वीज 1500',
  }[state.lang];
  const credit = {
    en: 'Ramesh ko 2000 udhaar',
    hi: 'रमेश को 2000 उधार',
    mr: 'रमेशला 2000 उधार',
  }[state.lang];
  return [t(state.lang, 'voiceExample'), short, credit];
}

function renderTextExamples() {
  $('#text-examples').innerHTML =
    `<strong>${escapeHtml(t(state.lang, 'exampleLabel'))}</strong>` +
    textExamples()
      .map(
        (example, index) =>
          `<button type="button" data-text-example="${index}">${escapeHtml(example)}</button>`
      )
      .join('');
}

function showTextStage(options = {}) {
  if (!state.entry) return;
  if (state.entry.recognizer) {
    state.entry.recognizer.destroy();
    state.entry.recognizer = null;
  }
  state.entry.stage = 'text';
  showStage('text');
  renderEngineLabels();

  const textarea = $('#text-input');
  textarea.value = options.prefill ?? state.entry.text ?? '';
  const notice = $('#text-error');
  notice.hidden = true;
  notice.className = 'notice';
  if (options.noticeKey) {
    notice.textContent = `${t(state.lang, options.noticeKey)} ${
      options.helpKey ? t(state.lang, options.helpKey) : ''
    }`.trim();
    notice.classList.add('info');
    notice.hidden = false;
  } else if (options.errorKey) {
    notice.textContent = t(state.lang, options.errorKey);
    notice.classList.add('error');
    notice.hidden = false;
  }
  renderTextExamples();
  $('#text-submit').textContent = t(state.lang, 'understand');
  $('#text-back').textContent = t(
    state.lang,
    options.noticeKey === 'voiceDenied' ? 'voiceTryAgain' : 'back'
  );
  textarea.focus();
}

function submitText() {
  if (!state.entry) return;
  const text = $('#text-input').value.trim();
  if (!text) {
    const notice = $('#text-error');
    notice.textContent = t(state.lang, 'errorEmptyText');
    notice.className = 'notice error';
    notice.hidden = false;
    return;
  }
  state.entry.text = text;
  state.entry.inputLang = state.lang;
  state.entry.source = 'text';
  parseEntry(text, state.lang);
}

async function parseEntry(text, lang) {
  if (!state.entry) return;
  const cleaned = normalizeTranscript(text);
  state.entry.text = cleaned;
  state.entry.stage = 'loading';
  showStage('loading');
  try {
    const result = await api.parse(cleaned, lang, localIsoDate(), state.entry.source || 'text');
    if (!state.entry) return;
    state.entry.draft = {
      entries: result.entries || [],
      questions: result.questions || [],
      totals: result.totals || null,
      text: result.text || text,
      engine: result.engine || null,
      lang: result.lang || lang,
    };
    state.entry.editing = false;
    renderEngineLabels();
    ensureLocalQuestions();
    renderReview();
  } catch (err) {
    if (!state.entry) return;
    if (handleSignedOut(err)) {
      closeEntry();
      return;
    }
    showTextStage({
      prefill: cleaned,
      errorKey: errorKeyFor(err),
    });
    toast(t(state.lang, errorKeyFor(err)));
  }
}

/* ------------------------------------------------------------------ */
/* review card                                                        */
/* ------------------------------------------------------------------ */

function findEntry(tempId) {
  return state.entry && state.entry.draft
    ? state.entry.draft.entries.find((e) => e.tempId === tempId)
    : null;
}

function amountCandidates(entry) {
  const matches = String(entry.source || '').match(/\d+(?:\.\d+)?/g) || [];
  return [...new Set(matches.map(Number))]
    .filter((value) => value > 0 && value !== Number(entry.amount))
    .slice(0, 4);
}

function hasQuestion(key, tempId) {
  return state.entry.draft.questions.some(
    (q) => q.key === key && q.entryTempIds.includes(tempId)
  );
}

function localQuestion(key, entry, extra = {}) {
  return {
    id: `local-${entry.tempId}-${key}`,
    key,
    blocking: key !== 'expense_category',
    entryTempIds: [entry.tempId],
    params: {},
    options: [],
    local: true,
    ...extra,
  };
}

function ensureLocalQuestions() {
  const draft = state.entry && state.entry.draft;
  if (!draft) return;
  const names = state.customers.slice(0, 6).map((c) => c.name);

  for (const entry of draft.entries) {
    if (entry.kind === 'unknown' && !hasQuestion('unknown_kind', entry.tempId)) {
      draft.questions.push(
        localQuestion('unknown_kind', entry, {
          options: KIND_KEYS.map((value) => ({ value })),
        })
      );
    }
    if (!(entry.amount > 0) && !hasQuestion('missing_amount', entry.tempId)) {
      draft.questions.push(localQuestion('missing_amount', entry));
    }
    const candidates = Array.isArray(entry.amountCandidates)
      ? entry.amountCandidates.map(Number).filter((value) => value > 0)
      : [];
    if (candidates.length > 1 && !hasQuestion('ambiguous_amount', entry.tempId)) {
      draft.questions.push(
        localQuestion('ambiguous_amount', entry, {
          params: { candidates },
          options: candidates.map((value) => ({ value: String(value) })),
        })
      );
    }
    if (
      entry.kind === 'credit' &&
      !entry.partyName &&
      !entry.nameConfirmed &&
      !hasQuestion('missing_customer_name', entry.tempId)
    ) {
      draft.questions.push(
        localQuestion('missing_customer_name', entry, {
          params: { role: 'credit' },
          options: names.map((value) => ({ value })),
        })
      );
    }
    if (
      entry.kind === 'payment' &&
      !entry.partyName &&
      !entry.nameConfirmed &&
      !hasQuestion('missing_customer_name', entry.tempId)
    ) {
      draft.questions.push(
        localQuestion('missing_customer_name', entry, {
          blocking: false,
          params: { role: 'payment' },
          options: [...names.map((value) => ({ value })), { value: '__none__', labelKey: 'noName' }],
        })
      );
    }
    if (
      entry.kind === 'expense' &&
      (!entry.category || entry.category === 'other') &&
      !hasQuestion('expense_category', entry.tempId)
    ) {
      draft.questions.push(
        localQuestion('expense_category', entry, {
          options: CATEGORY_KEYS.filter((key) => key !== 'other').map((value) => ({ value })),
        })
      );
    }
  }
}

function questionText(question) {
  const p = question.params || {};
  switch (question.key) {
    case 'unknown_kind':
      return t(state.lang, 'questionUnknownKind');
    case 'missing_amount':
      if (p.bills) return t(state.lang, 'questionMissingSaleAmount', { bills: p.bills });
      return t(state.lang, 'questionMissingAmount', { item: questionItem(p.item) });
    case 'missing_customer_name':
      return t(
        state.lang,
        p.role === 'payment' ? 'questionMissingPaymentName' : 'questionMissingCreditName'
      );
    case 'similar_name':
      return t(state.lang, 'questionSimilarName', { name: p.name || '' });
    case 'expense_category':
      return t(state.lang, 'questionExpenseCategory');
    case 'ambiguous_date':
      return t(state.lang, 'questionAmbiguousDate');
    case 'ambiguous_amount':
      return t(state.lang, 'questionAmbiguousAmount');
    case 'nothing_understood':
      return t(state.lang, 'questionNothing');
    default:
      return t(state.lang, 'questionUnknownKind');
  }
}

function questionItem(item) {
  if (!item) return kindLabel(state.lang, 'unknown');
  if (CATEGORY_KEYS.includes(item)) return categoryLabel(state.lang, item);
  if (KIND_KEYS.includes(item) || item === 'unknown') return kindLabel(state.lang, item);
  return item;
}

function optionLabel(question, option) {
  if (option.labelKey) return t(state.lang, option.labelKey, option.labelParams || {});
  if (question.key === 'unknown_kind') return kindLabel(state.lang, option.value);
  if (question.key === 'expense_category') return categoryLabel(state.lang, option.value);
  if (question.key === 'ambiguous_date') {
    return formatDate(state.lang, option.value, { weekday: true });
  }
  if (question.key === 'ambiguous_amount') {
    return formatMoney(Number(option.value));
  }
  return String(option.value);
}

function questionCard(question) {
  const options = (question.options || [])
    .map(
      (option) =>
        `<button type="button" class="option-chip${
          option.value === '__none__' ? ' skip' : ''
        }" data-qid="${escapeHtml(question.id)}" data-qvalue="${escapeHtml(option.value)}">${escapeHtml(
          optionLabel(question, option)
        )}</button>`
    )
    .join('');

  let extra = '';
  if (question.key === 'missing_amount' || question.key === 'ambiguous_amount') {
    extra = `<div class="q-inline">
      <input id="q-input-${escapeHtml(question.id)}" data-qinput="${escapeHtml(
        question.id
      )}" inputmode="decimal" type="text" placeholder="${escapeHtml(t(state.lang, 'amount'))}" />
      <button type="button" data-qid="${escapeHtml(
        question.id
      )}" data-qset="amount">${escapeHtml(t(state.lang, 'setValue'))}</button>
    </div>`;
  } else if (question.key === 'missing_customer_name') {
    extra = `<div class="q-inline">
      <input id="q-input-${escapeHtml(question.id)}" data-qinput="${escapeHtml(
        question.id
      )}" type="text" maxlength="80" placeholder="${escapeHtml(t(state.lang, 'customer'))}" />
      <button type="button" data-qid="${escapeHtml(
        question.id
      )}" data-qset="name">${escapeHtml(t(state.lang, 'setValue'))}</button>
    </div>`;
  } else if (question.key === 'nothing_understood') {
    extra = `<button type="button" class="option-chip" data-qretry="1">${escapeHtml(
      t(state.lang, 'retry')
    )}</button>`;
  }

  return `<div class="question-card${question.blocking ? ' blocking' : ''}">
    <p class="question-text">${svg('i-info')}<span>${escapeHtml(questionText(question))}</span></p>
    <div class="question-options">${options}</div>
    ${extra}
  </div>`;
}

function renderQuestions() {
  const draft = state.entry && state.entry.draft;
  const container = $('#questions');
  if (!draft || !draft.questions.length) {
    container.innerHTML = '';
    container.hidden = true;
    return;
  }
  container.hidden = false;
  container.innerHTML = draft.questions.map(questionCard).join('');
}

function answerQuestion(question, rawValue) {
  if (!question || !state.entry || !state.entry.draft) return;
  const value = String(rawValue ?? '').trim();
  const entries = question.entryTempIds.map(findEntry).filter(Boolean);

  switch (question.key) {
    case 'unknown_kind': {
      if (!KIND_KEYS.includes(value)) return;
      for (const entry of entries) {
        entry.kind = value;
        entry.kindUncertain = false;
        if (value !== 'sale') entry.billCount = null;
        if (value === 'expense' && !entry.category) entry.category = 'other';
      }
      break;
    }
    case 'missing_amount': {
      const amount = numberFromInput(value);
      if (!amount || amount <= 0) {
        toast(t(state.lang, 'errorAmount'));
        return;
      }
      for (const entry of entries) {
        entry.amount = amount;
        entry.amountUncertain = false;
      }
      break;
    }
    case 'missing_customer_name': {
      if (!value || value === '__none__') {
        if (question.params && question.params.role === 'credit') {
          toast(t(state.lang, 'errorCustomer'));
          return;
        }
        for (const entry of entries) entry.partyName = null;
      } else {
        for (const entry of entries) {
          entry.partyName = value;
          entry.nameUncertain = false;
        }
      }
      for (const entry of entries) entry.nameConfirmed = true;
      break;
    }
    case 'similar_name': {
      if (value && value !== '__new__') {
        for (const entry of entries) entry.partyName = value;
      }
      for (const entry of entries) entry.nameUncertain = false;
      break;
    }
    case 'expense_category': {
      if (!CATEGORY_KEYS.includes(value)) return;
      for (const entry of entries) entry.category = value;
      break;
    }
    case 'ambiguous_date': {
      if (!isValidIsoDate(value)) return;
      for (const entry of entries) {
        entry.date = value;
        entry.dateUncertain = false;
        entry.dateHint = null;
      }
      break;
    }
    case 'ambiguous_amount': {
      const amount = numberFromInput(value);
      if (!amount || amount <= 0) {
        toast(t(state.lang, 'errorAmount'));
        return;
      }
      for (const entry of entries) {
        entry.amount = amount;
        entry.amountUncertain = false;
        entry.amountCandidates = null;
      }
      break;
    }
    default:
      return;
  }

  state.entry.draft.questions = state.entry.draft.questions.filter((q) => q.id !== question.id);
  ensureLocalQuestions();
  renderReview();
}

function reviewRow(entry) {
  const kind = entry.kind;
  const uncertain =
    entry.amountUncertain ||
    !(entry.amount > 0) ||
    entry.nameUncertain ||
    entry.dateUncertain ||
    entry.kindUncertain;
  const amount = entry.amount > 0 ? formatMoney(entry.amount) : '—';
  const meta = [];
  if (kind === 'sale' && entry.billCount) {
    meta.push(t(state.lang, 'billCount', { n: entry.billCount }));
  }
  if ((kind === 'credit' || kind === 'payment') && entry.partyName) {
    meta.push(entry.partyName);
  }
  if (kind === 'expense') meta.push(categoryLabel(state.lang, entry.category));
  meta.push(formatDate(state.lang, entry.date, { year: false }));

  let editFields = '';
  if (state.entry.editing) {
    const kindOptions = KIND_KEYS.map(
      (key) =>
        `<option value="${key}"${key === kind ? ' selected' : ''}>${escapeHtml(
          kindLabel(state.lang, key)
        )}</option>`
    ).join('');
    const categoryOptions = CATEGORY_KEYS.map(
      (key) =>
        `<option value="${key}"${
          key === (entry.category || 'other') ? ' selected' : ''
        }>${escapeHtml(categoryLabel(state.lang, key))}</option>`
    ).join('');
    editFields = `<div class="review-edit-grid">
      <label>${escapeHtml(t(state.lang, 'entryType'))}
        <select class="review-select" data-field="kind" data-tempid="${escapeHtml(entry.tempId)}">${kindOptions}</select>
      </label>
      <label>${escapeHtml(t(state.lang, 'amount'))}
        <input class="review-amount-input" type="number" min="0.01" step="0.01" inputmode="decimal"
          data-field="amount" data-tempid="${escapeHtml(entry.tempId)}"
          value="${entry.amount > 0 ? Number(entry.amount) : ''}" />
      </label>
      ${
        kind === 'sale'
          ? `<label>${escapeHtml(t(state.lang, 'billsLabel'))}
              <input class="review-input" type="number" min="0" step="1" inputmode="numeric"
                data-field="billCount" data-tempid="${escapeHtml(entry.tempId)}"
                value="${entry.billCount || ''}" />
            </label>`
          : ''
      }
      ${
        kind === 'credit' || kind === 'payment'
          ? `<label class="full">${escapeHtml(t(state.lang, 'customer'))}
              <input class="review-input" type="text" maxlength="80"
                data-field="partyName" data-tempid="${escapeHtml(entry.tempId)}"
                value="${escapeHtml(entry.partyName || '')}" />
            </label>`
          : ''
      }
      ${
        kind === 'expense'
          ? `<label class="full">${escapeHtml(t(state.lang, 'category'))}
              <select class="review-select" data-field="category" data-tempid="${escapeHtml(
                entry.tempId
              )}">${categoryOptions}</select>
            </label>`
          : ''
      }
      <label class="full">${escapeHtml(t(state.lang, 'dateLabel'))}
        <input class="review-date" type="date" data-field="date" data-tempid="${escapeHtml(
          entry.tempId
        )}" value="${escapeHtml(entry.date)}" />
      </label>
    </div>`;
  }

  return `<div class="review-row kind-${escapeHtml(kind)}${uncertain ? ' uncertain' : ''}">
    <span class="review-icon">${svg(KIND_ICONS[kind] || 'i-info')}</span>
    <div class="review-body">
      <div class="review-head">
        <span class="review-kind">${escapeHtml(kindLabel(state.lang, kind))}</span>
        ${uncertain ? `<span class="badge">${svg('i-info')}${escapeHtml(t(state.lang, 'uncertain'))}</span>` : ''}
      </div>
      <div class="review-amount"><span class="currency">₹</span>${escapeHtml(
        formatNumber(entry.amount > 0 ? entry.amount : 0)
      )}</div>
      ${
        entry.amountUncertain && amountCandidates(entry).length
          ? `<div class="amount-suggestions"><span>${escapeHtml(
              t(state.lang, 'didYouMean')
            )}</span>${amountCandidates(entry)
              .map(
                (value) =>
                  `<button type="button" data-amount-fix="${escapeHtml(
                    entry.tempId
                  )}" data-value="${value}">${escapeHtml(formatMoney(value))}</button>`
              )
              .join('')}</div>`
          : ''
      }
      <div class="review-meta">${meta
        .map((item) => `<span class="meta-item">${escapeHtml(item)}</span>`)
        .join('<span>·</span>')}</div>
      ${entry.source ? `<div class="review-source">“${escapeHtml(entry.source)}”</div>` : ''}
      ${editFields}
    </div>
    ${
      state.entry.editing
        ? `<button type="button" class="review-remove" data-remove="${escapeHtml(
            entry.tempId
          )}" aria-label="${escapeHtml(t(state.lang, 'removeEntry'))}">${svg('i-close')}</button>`
        : ''
    }
  </div>`;
}

function renderReview() {
  const draft = state.entry && state.entry.draft;
  if (!draft) return;
  state.entry.stage = 'review';
  showStage('review');
  renderEngineLabels();
  renderQuestions();

  const container = $('#review-rows');
  if (!draft.entries.length) {
    container.innerHTML = `<div class="empty-state"><p>${escapeHtml(
      t(state.lang, 'questionNothing')
    )}</p></div>`;
  } else {
    container.innerHTML = draft.entries.map(reviewRow).join('');
  }

  const blocking = draft.questions.some((q) => q.blocking);
  const invalid = draft.entries.some(
    (e) => !(e.amount > 0) || !isValidIsoDate(e.date) || (e.kind === 'credit' && !e.partyName)
  );
  const saveButton = $('#review-save');
  saveButton.disabled = blocking || invalid || !draft.entries.length;
  saveButton.textContent = t(state.lang, 'saveEntries');
  $('#review-edit').textContent = t(state.lang, state.entry.editing ? 'doneEditing' : 'editEntries');
  $('#review-cancel').textContent = t(state.lang, 'cancel');
  const hint = $('#review-hint');
  hint.hidden = !(blocking || invalid);
  hint.textContent = t(state.lang, blocking ? 'reviewHint' : 'errorAmount');
}

function validateDraft() {
  const draft = state.entry && state.entry.draft;
  if (!draft) return ['empty'];
  const errors = [];
  if (!draft.entries.length) errors.push('empty');
  if (draft.questions.some((q) => q.blocking)) errors.push('questions');
  for (const entry of draft.entries) {
    if (!(entry.amount > 0)) errors.push('amount');
    if (!isValidIsoDate(entry.date)) errors.push('date');
    if (!KIND_KEYS.includes(entry.kind)) errors.push('kind');
    if (entry.kind === 'credit' && !String(entry.partyName || '').trim()) errors.push('customer');
    if (entry.kind === 'sale' && entry.billCount != null) {
      const n = Number(entry.billCount);
      if (!Number.isInteger(n) || n < 0) errors.push('bills');
    }
  }
  return [...new Set(errors)];
}

async function saveEntries() {
  const draft = state.entry && state.entry.draft;
  if (!draft) return;
  // A double tap or a second submit while the first request is in flight must
  // never record the same sale twice.
  if (state.entry.saving || state.entry.saved) return;
  const errors = validateDraft();
  if (errors.length) {
    const hint = $('#review-hint');
    hint.hidden = false;
    hint.textContent = t(state.lang, errors.includes('questions') ? 'reviewHint' : 'errorAmount');
    toast(t(state.lang, errors.includes('questions') ? 'reviewHint' : 'errorAmount'));
    return;
  }
  stopReviewCommand();

  const payload = draft.entries.map((entry) => ({
    kind: entry.kind,
    amount: Number(entry.amount),
    billCount: entry.kind === 'sale' && entry.billCount ? Number(entry.billCount) : null,
    partyName:
      entry.kind === 'credit' || entry.kind === 'payment' ? entry.partyName || null : null,
    category: entry.kind === 'expense' ? entry.category || 'other' : null,
    date: entry.date,
    note: String(entry.source || '').slice(0, 500) || null,
  }));

  if (!state.entry.requestId) state.entry.requestId = newRequestId();
  state.entry.saving = true;
  const button = $('#review-save');
  button.disabled = true;
  button.textContent = t(state.lang, 'saving');
  try {
    const result = await api.saveEntries(
      payload,
      draft.text,
      localIsoDate(),
      state.entry.requestId
    );
    state.entry.saved = result.saved || [];
    state.entry.balances = result.balances || [];
    renderSuccess();
    if (state.entry.saved.length) speakText(spokenSummary(state.entry.saved));
    loadHome().catch((err) => handleSignedOut(err));
    loadCustomers().catch((err) => handleSignedOut(err));
    if (!$('#entry-overlay').hidden) renderEngineLabels();
  } catch (err) {
    if (handleSignedOut(err)) {
      closeEntry();
      return;
    }
    const message = t(state.lang, errorKeyFor(err));
    const hint = $('#review-hint');
    hint.hidden = false;
    hint.textContent = message;
    toast(message);
  } finally {
    state.entry.saving = false;
    if (!state.entry.saved) {
      button.disabled = false;
      button.textContent = t(state.lang, 'saveEntries');
    }
  }
}

function renderSuccess() {
  const saved = state.entry.saved || [];
  $('#success-summary').textContent = t(state.lang, 'savedSummary', { n: saved.length });
  $('#success-list').innerHTML = saved
    .map((entry) => {
      let detail = kindLabel(state.lang, entry.kind);
      if (entry.kind === 'sale' && entry.billCount) {
        detail = `${detail} · ${t(state.lang, 'billCount', { n: entry.billCount })}`;
      } else if (entry.partyName) {
        detail = `${detail} · ${entry.partyName}`;
      } else if (entry.category) {
        detail = `${detail} · ${categoryLabel(state.lang, entry.category)}`;
      }
      return `<div class="success-row"><span>${escapeHtml(
        detail
      )}</span><span>${escapeHtml(formatMoney(entry.amount))}</span></div>`;
    })
    .join('');

  const balances = state.entry.balances || [];
  const seenCustomers = new Set();
  const remaining = [];
  for (const entry of saved) {
    if (!entry.customerId || seenCustomers.has(entry.customerId)) continue;
    seenCustomers.add(entry.customerId);
    const balance = balances.find((b) => b.id === entry.customerId);
    if (balance && balance.outstanding > 0) {
      remaining.push(
        t(state.lang, 'remainingAfterSave', {
          name: balance.name,
          amount: formatMoney(balance.outstanding),
        })
      );
    }
  }
  $('#success-remaining').innerHTML = remaining
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join('');
  $('#success-home').textContent = t(state.lang, 'backHome');
  $('#success-again').textContent = t(state.lang, 'recordAnother');
  startUndoTimer(saved.map((entry) => entry.id).filter((id) => Number.isInteger(id)));
  state.entry.stage = 'success';
  showStage('success');
}

/* ------------------------------------------------------------------ */
/* events                                                             */
/* ------------------------------------------------------------------ */

function bindEvents() {
  $$('[data-lang]').forEach((el) => {
    el.addEventListener('click', () => chooseFirstLanguage(el.dataset.lang));
  });

  $('#auth-lang-btn').addEventListener('click', () => changeLanguage(cycleLanguages()));
  $('#lang-chip').addEventListener('click', () =>
    changeLanguage(cycleLanguages(), { syncServer: true })
  );

  $$('[data-auth-tab]').forEach((el) => {
    el.addEventListener('click', () => {
      state.authMode = el.dataset.authTab;
      $('#auth-error').hidden = true;
      renderAuthMode();
    });
  });
  $('#auth-switch').addEventListener('click', () => {
    state.authMode = state.authMode === 'login' ? 'signup' : 'login';
    $('#auth-error').hidden = true;
    renderAuthMode();
  });
  $('#auth-form').addEventListener('submit', submitAuth);
  $('#auth-username').addEventListener('input', () => {
    $('#auth-error').hidden = true;
  });
  $('#auth-password').addEventListener('input', () => {
    $('#auth-error').hidden = true;
  });

  $$('.bottom-nav button').forEach((el) => {
    el.addEventListener('click', () => switchView(el.dataset.tab));
  });
  $$('[data-go]').forEach((el) => {
    el.addEventListener('click', () => {
      if (el.dataset.range) setRange(el.dataset.range);
      switchView(el.dataset.go);
    });
  });
  $('#view-all').addEventListener('click', () => {
    setRange('today');
    switchView('reports');
  });
  $('#close-day-btn').addEventListener('click', closeMyDay);
  $('#report-customers-link').addEventListener('click', () => switchView('customers'));
  $('#report-entries').addEventListener('click', (event) => {
    const editButton = event.target.closest('[data-edit-entry]');
    if (editButton) {
      const entry = state.report?.entries?.find((e) => e.id === Number(editButton.dataset.editEntry));
      if (entry) openEditEntry(entry);
      return;
    }
    const deleteButton = event.target.closest('[data-delete-entry]');
    if (deleteButton) deleteSavedEntry(Number(deleteButton.dataset.deleteEntry));
  });

  $('#edit-form').addEventListener('submit', saveEditEntry);
  $('#edit-close').addEventListener('click', closeEditEntry);
  $('#edit-cancel').addEventListener('click', closeEditEntry);
  $('#edit-overlay').addEventListener('click', (event) => {
    if (event.target === $('#edit-overlay')) closeEditEntry();
  });

  $('#mic-btn').addEventListener('click', () => openEntry('voice'));
  $('#type-link').addEventListener('click', () => openEntry('text'));

  $('#customer-search').addEventListener('input', (event) => {
    state.customerQuery = event.target.value;
    renderCustomers();
  });
  $('#customers-list').addEventListener('click', (event) => {
    const button = event.target.closest('[data-customer-id]');
    if (button) openCustomer(Number(button.dataset.customerId));
  });
  $('#customer-close').addEventListener('click', () => closeOverlay($('#customer-overlay')));
  $('#customer-overlay').addEventListener('click', (event) => {
    if (event.target === $('#customer-overlay')) closeOverlay($('#customer-overlay'));
  });
  $('#customer-body').addEventListener('submit', submitPayment);

  $$('#range-tabs button').forEach((el) => {
    el.addEventListener('click', () => {
      setRange(el.dataset.range);
      loadReports();
    });
  });
  $$('[data-export-format]').forEach((el) => {
    el.addEventListener('click', () => {
      state.exportFormat = el.dataset.exportFormat;
      $$('[data-export-format]').forEach((button) =>
        button.classList.toggle('active', button === el)
      );
      updateExportLinks();
    });
  });

  $('#ask-form').addEventListener('submit', (event) => {
    event.preventDefault();
    submitAsk($('#ask-input').value);
  });
  $('#ask-mic-btn').addEventListener('click', toggleAskMic);
  $('#ask-examples').addEventListener('click', (event) => {
    const button = event.target.closest('[data-ask-example]');
    if (!button) return;
    const example = askExamples()[Number(button.dataset.askExample)];
    if (example) submitAsk(example);
  });

  $('#settings-btn').addEventListener('click', openSettings);
  $('#settings-close').addEventListener('click', () => closeOverlay($('#settings-overlay')));
  $('#read-back-toggle').addEventListener('change', (event) => {
    setReadBack(event.target.checked);
  });
  $('#settings-overlay').addEventListener('click', (event) => {
    if (event.target === $('#settings-overlay')) closeOverlay($('#settings-overlay'));
  });
  $$('[data-set-lang]').forEach((el) => {
    el.addEventListener('click', () => {
      changeLanguage(el.dataset.setLang, { syncServer: true }).then(() => renderSettings());
    });
  });
  $('#load-demo').addEventListener('click', loadDemoData);
  $('#remove-demo').addEventListener('click', removeDemoData);
  $('#logout-btn').addEventListener('click', logout);

  // entry sheet
  $('#entry-close').addEventListener('click', closeEntry);
  $('#voice-stop').addEventListener('click', toggleListening);
  $('#voice-type-instead').addEventListener('click', () =>
    showTextStage({ prefill: state.entry ? state.entry.text : '' })
  );
  $('#dictation-label').addEventListener('click', () => $('#dictation-input').focus());
  $('#wispr-help-btn').addEventListener('click', () => {
    const help = $('#wispr-help');
    help.hidden = !help.hidden;
  });
  $('#dictation-send').addEventListener('click', () => {
    if (!state.entry) return;
    const text = $('#dictation-input').value.trim();
    if (!text) {
      toast(t(state.lang, 'errorEmptyText'));
      $('#dictation-input').focus();
      return;
    }
    state.entry.text = text;
    state.entry.inputLang = state.lang;
    state.entry.source = 'voice';
    parseEntry(text, state.lang);
  });
  $('#text-submit').addEventListener('click', submitText);
  $('#text-back').addEventListener('click', () => {
    state.entry.stage = 'voice';
    startVoiceStage();
  });
  $('#text-input').addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      submitText();
    }
  });
  $('#text-examples').addEventListener('click', (event) => {
    const button = event.target.closest('[data-text-example]');
    if (!button) return;
    const examples = textExamples();
    $('#text-input').value = examples[Number(button.dataset.textExample)] || '';
    $('#text-input').focus();
  });

  $('#review-save').addEventListener('click', saveEntries);
  $('#review-edit').addEventListener('click', toggleEntryEditing);
  $('#review-mic').addEventListener('click', startReviewCommand);
  $('#review-cancel').addEventListener('click', closeEntry);
  $('#review-transcript').addEventListener('click', () => {
    if (!state.entry || !state.entry.draft) return;
    showTextStage({
      prefill: state.entry.draft.text || state.entry.text || '',
      noticeKey: 'checkTranscript',
      helpKey: 'checkTranscriptHelp',
    });
  });
  $('#success-home').addEventListener('click', () => {
    closeEntry();
    switchView('home');
  });
  $('#success-again').addEventListener('click', resetEntryAnother);
  $('#success-undo').addEventListener('click', undoSave);

  $('#questions').addEventListener('click', (event) => {
    const retry = event.target.closest('[data-qretry]');
    if (retry) {
      showTextStage({ prefill: state.entry.draft ? state.entry.draft.text : '' });
      return;
    }
    const setButton = event.target.closest('[data-qset]');
    if (setButton && state.entry && state.entry.draft) {
      const question = state.entry.draft.questions.find((q) => q.id === setButton.dataset.qid);
      const input = $(`#q-input-${CSS.escape(setButton.dataset.qid)}`);
      if (question) answerQuestion(question, input ? input.value : '');
      return;
    }
    const option = event.target.closest('[data-qvalue]');
    if (option && state.entry && state.entry.draft) {
      const question = state.entry.draft.questions.find((q) => q.id === option.dataset.qid);
      if (question) answerQuestion(question, option.dataset.qvalue);
    }
  });
  $('#questions').addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    const input = event.target.closest('[data-qinput]');
    if (!input || !state.entry || !state.entry.draft) return;
    event.preventDefault();
    const question = state.entry.draft.questions.find((q) => q.id === input.dataset.qinput);
    if (question) answerQuestion(question, input.value);
  });

  $('#review-rows').addEventListener('input', handleReviewFieldChange);
  $('#review-rows').addEventListener('change', handleReviewFieldChange);
  $('#review-rows').addEventListener('click', (event) => {
    const amountFix = event.target.closest('[data-amount-fix]');
    if (amountFix && state.entry && state.entry.draft) {
      const entry = findEntry(amountFix.dataset.amountFix);
      const value = Number(amountFix.dataset.value);
      if (entry && Number.isFinite(value) && value > 0) {
        entry.amount = value;
        entry.amountUncertain = false;
        renderReview();
      }
      return;
    }
    const remove = event.target.closest('[data-remove]');
    if (!remove || !state.entry || !state.entry.draft) return;
    const id = remove.dataset.remove;
    state.entry.draft.entries = state.entry.draft.entries.filter((e) => e.tempId !== id);
    state.entry.draft.questions = state.entry.draft.questions.filter(
      (q) => !q.entryTempIds.includes(id)
    );
    renderReview();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (!$('#edit-overlay').hidden) closeEditEntry();
    else if (!$('#customer-overlay').hidden) closeOverlay($('#customer-overlay'));
    else if (!$('#settings-overlay').hidden) closeOverlay($('#settings-overlay'));
    else if (!$('#entry-overlay').hidden) closeEntry();
  });
}

function handleReviewFieldChange(event) {
  const field = event.target.dataset.field;
  if (!field || !state.entry || !state.entry.draft) return;
  const entry = findEntry(event.target.dataset.tempid);
  if (!entry) return;
  const value = event.target.value;

  if (field === 'kind') {
    if (!KIND_KEYS.includes(value)) return;
    entry.kind = value;
    entry.kindUncertain = false;
    if (value !== 'sale') entry.billCount = null;
    if (value === 'expense' && !entry.category) entry.category = 'other';
    ensureLocalQuestions();
    renderReview();
    return;
  }
  if (field === 'amount') {
    entry.amount = numberFromInput(value);
    entry.amountUncertain = false;
  } else if (field === 'billCount') {
    const n = numberFromInput(value);
    entry.billCount = n == null ? null : Math.max(0, Math.trunc(n));
  } else if (field === 'partyName') {
    entry.partyName = String(value).trim() || null;
    entry.nameUncertain = false;
    entry.nameConfirmed = true;
  } else if (field === 'category') {
    entry.category = CATEGORY_KEYS.includes(value) ? value : 'other';
  } else if (field === 'date') {
    entry.date = value;
    entry.dateUncertain = false;
    entry.dateHint = null;
    state.entry.draft.questions = state.entry.draft.questions.filter(
      (q) => q.key !== 'ambiguous_date' || !q.entryTempIds.includes(entry.tempId)
    );
  }
  const saveButton = $('#review-save');
  if (saveButton && !saveButton.disabled) {
    const errors = validateDraft();
    saveButton.disabled = errors.length > 0;
  }
}

/* ------------------------------------------------------------------ */
/* boot                                                               */
/* ------------------------------------------------------------------ */

async function init() {
  bindEvents();
  loadReadBackSetting();
  try {
    state.config = await api.config();
    state.engine = state.config.engine || null;
  } catch {
    state.config = null;
  }

  try {
    const saved = window.localStorage.getItem('hs_lang');
    if (saved && LANG_INFO[saved]) {
      state.lang = saved;
      state.langChosen = true;
    }
  } catch {
  }

  applyLang();
  if (!state.langChosen) {
    showScreen('language');
    return;
  }
  await resumeSession();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
