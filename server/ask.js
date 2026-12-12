'use strict';

const {
  normalizeName,
  customerBalances,
  customerLedger,
  report,
  sumKind,
  totalOutstanding,
  toRupees,
} = require('./db');
const {
  normalizeText,
  tokenize,
  addDays,
  todayIso,
  isValidDate,
  nameSimilarity,
} = require('./parser');
const { strings, langOf, formatMoney, formatDate } = require('./i18n');

const SALES_WORDS = new Set([
  'sale', 'sales', 'bikri', 'bikari', 'vikri', 'बिक्री', 'विक्री', 'becha', 'bech',
  'kamaya', 'kamai', 'kamaye', 'income', 'aay', 'आय', 'आयat',
]);
const EXPENSE_WORDS = new Set([
  'kharcha', 'kharch', 'kharach', 'expense', 'expenses', 'खर्च', 'खर्चा', 'lagat', 'लागत',
  'भरला', 'भरले', 'भरली', 'भरून', 'भरा', 'bharla', 'bharle',
]);
const PAYMENT_WORDS = new Set([
  'payment', 'payments', 'received', 'gives', 'give', 'gave', 'paid',
  'mila', 'mile', 'mili', 'jama', 'vasool',
  'जमा', 'मिळाले', 'मिळाला', 'वसूल', 'मिला', 'मिले', 'aaya', 'aaye',
]);
const CREDIT_WORDS = new Set([
  'udhaar', 'udhar', 'udhari', 'credit', 'credits', 'उधार', 'उधारी', 'दिले', 'diya', 'दिया',
]);
const OUTSTANDING_WORDS = new Set([
  'udhaar', 'udhar', 'udhari', 'baki', 'baaki', 'outstanding', 'due', 'owed', 'owes',
  'credits', 'remaining', 'left', 'lena', 'paisa', 'पैसा', 'वसूल',
  'बाकी', 'उधार', 'उधारी', 'येणे', 'येणं', 'बाकीचे',
]);
const REMAINING_WORDS = new Set([
  'remaining', 'left', 'balance', 'baaki', 'baki', 'बाकी', 'शिल्लक', 'उरलेलं',
]);
const BILL_WORDS = new Set(['bill', 'bills', 'बिल', 'बिले', 'बिलं']);
const CUSTOMER_WORDS = new Set([
  'customer', 'customers', 'grahak', 'ग्राहक', 'गिऱ्हाईक', 'client', 'party',
]);

function hasAny(tokens, set) {
  return tokens.some((t) => set.has(t));
}

const MONTH_NAMES = {
  jan: 1, january: 1, janvari: 1, जनवरी: 1,
  feb: 2, february: 2, फरवरी: 2, फेब्रुवारी: 2,
  mar: 3, march: 3, मार्च: 3,
  apr: 4, april: 4, अप्रैल: 4, एप्रिल: 4,
  may: 5, मई: 5, मे: 5,
  jun: 6, june: 6, जून: 6,
  jul: 7, july: 7, जुलाई: 7, जुलै: 7,
  aug: 8, august: 8, अगस्त: 8, ऑगस्ट: 8,
  sep: 9, sept: 9, september: 9, सितंबर: 9, सप्टेंबर: 9,
  oct: 10, october: 10, अक्टूबर: 10, ऑक्टोबर: 10,
  nov: 11, november: 11, नवंबर: 11, नोव्हेंबर: 11,
  dec: 12, december: 12, दिसंबर: 12, डिसेंबर: 12,
};
const DAY_WORDS = new Set(['tarikh', 'tareekh', 'taareekh', 'तारीख', 'तारखेला', 'तारखेस']);

function makeDate(year, month, day) {
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return dt.toISOString().slice(0, 10);
}

function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function previousMonth(year, month) {
  return month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
}

/** "12/12", "12-12-2026", "12 December", "December 12", "12 tareekh". */
function parseExplicitDate(question, base) {
  const numeric = question.match(
    /\b(\d{1,2})\s*[\/\-.]\s*(\d{1,2})(?:\s*[\/\-.]\s*(\d{2,4}))?\b/
  );
  if (numeric) {
    let day = Number(numeric[1]);
    let month = Number(numeric[2]);
    let year = numeric[3] ? Number(numeric[3]) : Number(base.slice(0, 4));
    if (year < 100) year += 2000;
    if (month > 12 && day <= 12) {
      const swap = day;
      day = month;
      month = swap;
    }
    const built = makeDate(year, month, day);
    if (built) return built;
  }

  const tokens = tokenize(question);
  for (let i = 0; i < tokens.length; i += 1) {
    const month = MONTH_NAMES[tokens[i]];
    if (!month) continue;
    let day = null;
    if (/^\d{1,2}$/.test(tokens[i - 1] || '')) day = Number(tokens[i - 1]);
    else if (/^\d{1,2}$/.test(tokens[i + 1] || '')) day = Number(tokens[i + 1]);
    if (!day) continue;
    const built = makeDate(Number(base.slice(0, 4)), month, day);
    if (built) return built;
  }

  for (let i = 0; i < tokens.length; i += 1) {
    if (!DAY_WORDS.has(tokens[i])) continue;
    if (!/^\d{1,2}$/.test(tokens[i - 1] || '')) continue;
    const [year, month] = base.split('-').map(Number);
    const built = makeDate(year, month, Number(tokens[i - 1]));
    if (built) return built;
  }

  return null;
}

function parsePeriod(question, localDate, langInput) {
  const q = normalizeText(question);
  const tokens = tokenize(q);
  const base = isValidDate(localDate) ? localDate : todayIso();

  const explicit = parseExplicitDate(q, base);
  if (explicit) {
    return {
      from: explicit,
      to: explicit,
      labelKey: 'date',
      label: formatDate(explicit, langInput),
      key: 'date',
    };
  }

  if (
    q.includes('pichle hafte') || q.includes('last week') || q.includes('गए हफ्ते') ||
    q.includes('पिछले हफ्ते') || q.includes('मागील आठवड्यात') ||
    tokens.includes('magil') || tokens.includes('gaye')
  ) {
    const to = addDays(base, -7);
    return { from: addDays(to, -6), to, labelKey: 'lastWeek', key: 'lastWeek' };
  }

  if (
    q.includes('pichle mahine') || q.includes('last month') || q.includes('पिछले महीने') ||
    q.includes('गए महीने') || q.includes('मागील महिन्यात') ||
    tokens.includes('magila') || tokens.includes('magil')
  ) {
    const [year, month] = base.split('-').map(Number);
    const prev = previousMonth(year, month);
    return {
      from: `${prev.year}-${String(prev.month).padStart(2, '0')}-01`,
      to: `${prev.year}-${String(prev.month).padStart(2, '0')}-${daysInMonth(
        prev.year,
        prev.month
      )}`,
      labelKey: 'lastMonth',
      key: 'lastMonth',
    };
  }

  if (
    q.includes('is saal') || q.includes('this year') || q.includes('इस साल') ||
    q.includes('या वर्षी') || tokens.includes('saal') || tokens.includes('वर्ष')
  ) {
    return { from: `${base.slice(0, 4)}-01-01`, to: base, labelKey: 'thisYear', key: 'thisYear' };
  }

  if (
    q.includes('is hafte') || q.includes('this week') || q.includes('इस हफ्ते') ||
    q.includes('या आठवड्यात') || tokens.includes('week') || tokens.includes('hafta') ||
    tokens.includes('हफ्ते') || tokens.includes('सप्ताह') || tokens.includes('आठवडा') ||
    tokens.includes('आठवड्यात')
  ) {
    return { from: addDays(base, -6), to: base, labelKey: 'thisWeek', key: 'week' };
  }

  if (
    q.includes('is mahine') || q.includes('this month') || q.includes('इस महीने') ||
    q.includes('या महिन्यात') || tokens.includes('month') || tokens.includes('mahina') ||
    tokens.includes('mahine') || tokens.includes('महीने') || tokens.includes('महिना') ||
    tokens.includes('महिन्यात')
  ) {
    const [y, m] = base.split('-').map(Number);
    return {
      from: `${base.slice(0, 4)}-${String(m).padStart(2, '0')}-01`,
      to: base,
      labelKey: 'thisMonth',
      key: 'month',
    };
  }

  if (tokens.includes('parso') || tokens.includes('parson') || tokens.includes('परसों') ||
      tokens.includes('परसो') || tokens.includes('parva') || tokens.includes('parvaa') ||
      tokens.includes('परवा')) {
    const d = addDays(base, -2);
    return { from: d, to: d, labelKey: 'parso', key: 'parso' };
  }

  if (tokens.includes('kal') || tokens.includes('कल') || tokens.includes('काल') ||
      tokens.includes('yesterday') || tokens.includes('कालच')) {
    const d = addDays(base, -1);
    return { from: d, to: d, labelKey: 'yesterday', key: 'yesterday' };
  }

  return { from: base, to: base, labelKey: 'today', key: 'today' };
}

function matchCustomer(question, balances) {
  const q = normalizeName(question);
  const tokens = tokenize(q);

  let best = null;
  for (const customer of balances) {
    const n = normalizeName(customer.name);
    if (!n) continue;
    if (n.length >= 3 && q.includes(n)) {
      if (!best || n.length > normalizeName(best.name).length) best = customer;
    }
  }
  if (best) return best;

  for (const token of tokens) {
    if (token.length < 3) continue;
    for (const customer of balances) {
      const score = nameSimilarity(token, customer.name);
      if (score >= 0.82 && (!best || score > best._score)) {
        best = { ...customer, _score: score };
      }
    }
  }
  return best;
}

function answerQuestion(userId, question, langInput, localDate) {
  const lang = langOf(langInput);
  const L = strings[lang];
  const q = normalizeText(question);
  const tokens = tokenize(q);
  const period = parsePeriod(q, localDate, lang);
  const periodLabel = period.label || L[period.labelKey] || '';
  const balances = customerBalances(userId);
  const customer = matchCustomer(q, balances);
  const outstanding = totalOutstanding(userId);
  const owedCount = balances.filter((c) => c.outstanding > 0).length;

  const wantsOutstanding = hasAny(tokens, OUTSTANDING_WORDS);
  const wantsRemaining = hasAny(tokens, REMAINING_WORDS);
  const asksGiven =
    hasAny(tokens, new Set(['diya', 'dila', 'dile', 'given', 'दिया', 'दिले'])) ||
    q.includes('diya') ||
    q.includes('दिया');
  const wantsPayment = hasAny(tokens, PAYMENT_WORDS);
  const wantsCredit = hasAny(tokens, CREDIT_WORDS);
  const wantsSales = hasAny(tokens, SALES_WORDS);
  const wantsExpense = hasAny(tokens, EXPENSE_WORDS);
  const wantsBills = hasAny(tokens, BILL_WORDS);
  const wantsCustomers = hasAny(tokens, CUSTOMER_WORDS);
  const wantsSummary =
    q.includes('total') || q.includes('hisab') || q.includes('hishob') ||
    q.includes('summary') || q.includes('हिसाब') || q.includes('हिशोब') ||
    q.includes('एकूण') || q.includes('जमा');

  const sales = sumKind(userId, 'sale', period.from, period.to);
  const expenses = sumKind(userId, 'expense', period.from, period.to);
  const payments = sumKind(userId, 'payment', period.from, period.to);
  const credit = sumKind(userId, 'credit', period.from, period.to);
  const noData =
    sales.amount === 0 &&
    expenses.amount === 0 &&
    payments.amount === 0 &&
    credit.amount === 0 &&
    sales.bills === 0;
  if (noData && ['today', 'yesterday', 'parso', 'date'].includes(period.key)) {
    return { answer: L.noEntries, intent: 'empty' };
  }

  if (customer) {
    if (wantsCredit && (asksGiven || (!wantsOutstanding && !wantsRemaining))) {
      return {
        answer: L.customerCredit(customer.name, formatMoney(customer.credit)),
        intent: 'customer_credit',
      };
    }
    if (wantsRemaining || (wantsOutstanding && !wantsCredit)) {
      if (customer.outstanding > 0) {
        return {
          answer: L.customerRemaining(customer.name, formatMoney(customer.outstanding)),
          intent: 'customer_balance',
        };
      }
      if (customer.net < 0) {
        return {
          answer: L.customerExtra(customer.name, formatMoney(Math.abs(customer.net))),
          intent: 'customer_balance',
        };
      }
      return { answer: L.customerSettled(customer.name), intent: 'customer_balance' };
    }
    if (wantsPayment) {
      return {
        answer: L.customerPaid(customer.name, formatMoney(customer.paid)),
        intent: 'customer_paid',
      };
    }
    if (customer.outstanding > 0) {
      return {
        answer: L.customerOwes(customer.name, formatMoney(customer.outstanding)),
        intent: 'customer_balance',
      };
    }
    if (customer.net < 0) {
      return {
        answer: L.customerExtra(customer.name, formatMoney(Math.abs(customer.net))),
        intent: 'customer_balance',
      };
    }
    return { answer: L.customerSettled(customer.name), intent: 'customer_balance' };
  }

  if (wantsBills) {
    return {
      answer: L.bills(periodLabel, sales.bills, formatMoney(sales.amount)),
      intent: 'bills',
    };
  }

  if (wantsCustomers && !wantsSales && !wantsExpense) {
    return { answer: L.customerCount(owedCount), intent: 'customers' };
  }

  if (wantsSales) {
    return {
      answer: L.sales(periodLabel, formatMoney(sales.amount), sales.bills),
      intent: 'sales',
    };
  }

  if (wantsExpense) {
    return {
      answer: L.expenses(periodLabel, formatMoney(expenses.amount)),
      intent: 'expenses',
    };
  }

  if (wantsOutstanding) {
    const owed = balances.filter((c) => c.outstanding > 0);
    if (owed.length) {
      const list = owed
        .slice(0, 5)
        .map((c) => `${c.name}: ${formatMoney(c.outstanding)}`)
        .join(', ');
      return {
        answer: L.outstandingList(list, owed.length),
        intent: 'outstanding',
      };
    }
    return {
      answer: L.outstanding(formatMoney(outstanding), owedCount),
      intent: 'outstanding',
    };
  }

  if (wantsPayment) {
    return {
      answer: L.payments(periodLabel, formatMoney(payments.amount)),
      intent: 'payments',
    };
  }

  if (wantsCredit) {
    return {
      answer: L.credit(periodLabel, formatMoney(credit.amount)),
      intent: 'credit',
    };
  }

  const empty =
    sales.amount === 0 && expenses.amount === 0 && payments.amount === 0 &&
    credit.amount === 0 && sales.bills === 0;

  if (wantsSummary || empty) {
    if (empty && period.key === 'today') {
      return { answer: L.noEntries, intent: 'empty' };
    }
    return {
      answer:
        period.key === 'today'
          ? L.summary(
              formatMoney(sales.amount),
              formatMoney(payments.amount),
              formatMoney(expenses.amount),
              formatMoney(outstanding)
            )
          : L.summaryRange(
              periodLabel,
              formatMoney(sales.amount),
              formatMoney(payments.amount),
              formatMoney(expenses.amount),
              formatMoney(outstanding)
            ),
      intent: 'summary',
    };
  }

  return { answer: L.fallback, intent: 'fallback' };
}

/** Entries that back an answer, so the UI can show its working. */
function transactionsFor(userId, question, localDate, intent) {
  if (!intent || intent === 'empty' || intent === 'fallback') return [];
  const q = normalizeText(question);
  const period = parsePeriod(q, localDate);
  const balances = customerBalances(userId);
  const customer = matchCustomer(q, balances);
  const shape = (e) => ({
    date: e.date,
    kind: e.kind,
    customerName: e.customerName || null,
    amount: e.amount,
    isDemo: Boolean(e.isDemo),
  });

  if (customer) {
    const ledger = customerLedger(userId).find(
      (c) => normalizeName(c.name) === normalizeName(customer.name)
    );
    return ledger ? ledger.entries.map(shape) : [];
  }

  if (intent === 'outstanding') {
    const owed = new Set(
      balances.filter((c) => c.outstanding > 0).map((c) => normalizeName(c.name))
    );
    return customerLedger(userId)
      .filter((c) => owed.has(normalizeName(c.name)))
      .flatMap((c) => c.entries.map(shape));
  }

  const entries = report(userId, period.from, period.to).entries;
  const kindForIntent = {
    sales: ['sale'],
    bills: ['sale'],
    expenses: ['expense'],
    payments: ['payment'],
    credit: ['credit'],
  };
  const kinds = kindForIntent[intent];
  return (kinds ? entries.filter((e) => kinds.includes(e.kind)) : entries).map(shape);
}

module.exports = { answerQuestion, transactionsFor, parsePeriod, matchCustomer };
