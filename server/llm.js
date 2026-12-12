'use strict';

const { CATEGORY_KEYS, isValidDate, todayIso, normalizeRupees } = require('./parser');

const CATEGORY_ALIASES = {
  electricity: 'electricity', bijli: 'electricity', current: 'electricity', light: 'electricity',
  rent: 'rent', bhada: 'rent', kiraya: 'rent',
  salary: 'salary', pagar: 'salary', wages: 'salary', mazdoori: 'salary',
  transport: 'transport', petrol: 'transport', diesel: 'transport', travel: 'transport',
  supplies: 'supplies', stock: 'supplies', maal: 'supplies', goods: 'supplies',
  food: 'food', chai: 'food', khana: 'food', tea: 'food',
  phone: 'phone', mobile: 'phone', recharge: 'phone', internet: 'phone',
  utilities: 'utilities', gas: 'utilities', water: 'utilities', pani: 'utilities',
  other: 'other', misc: 'other', general: 'other',
};

const KIND_ALIASES = {
  sale: 'sale', sales: 'sale', bikri: 'sale', income: 'sale', revenue: 'sale',
  payment: 'payment', payment_received: 'payment', received: 'payment',
  cash_received: 'payment', collection: 'payment', mila: 'payment',
  credit: 'credit', credit_given: 'credit', udhaar: 'credit', udhari: 'credit',
  loan_given: 'credit', due: 'credit',
  expense: 'expense', expenses: 'expense', kharcha: 'expense', kharch: 'expense',
  purchase: 'expense', paid: 'expense',
  unknown: 'unknown', other: 'unknown', unclear: 'unknown',
};

function apiKey() {
  return process.env.OPENAI_API_KEY || process.env.LLM_API_KEY || '';
}

function aiModel() {
  return process.env.LLM_MODEL || 'gpt-4o-mini';
}

function aiConfigured() {
  return Boolean(apiKey());
}

function engineInfo() {
  return {
    mode: aiConfigured() ? 'ai' : 'demo',
    model: aiConfigured() ? aiModel() : null,
    configured: aiConfigured(),
  };
}

function parseAmount(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return normalizeRupees(value);
  if (typeof value === 'string') {
    const cleaned = value
      .replace(/[₹,\s]/g, '')
      .replace(/(?:rs|rupees?|rupaye)/gi, '')
      .replace(/[^\d.\-]/g, '');
    const n = Number.parseFloat(cleaned);
    if (Number.isFinite(n)) return normalizeRupees(n);
  }
  return null;
}

function normalizeCategory(value) {
  if (!value) return null;
  const key = String(value).toLowerCase().trim();
  const mapped = CATEGORY_ALIASES[key];
  if (mapped) return mapped;
  return CATEGORY_KEYS.includes(key) ? key : 'other';
}

function normalizeLlmEntries(raw, { localDate, text }) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw.slice(0, 30)) {
    if (!item || typeof item !== 'object') continue;
    const kind = KIND_ALIASES[String(item.kind || '').toLowerCase().trim()] || 'unknown';
    let amount = parseAmount(item.amount);
    if (amount !== null && amount <= 0) amount = null;

    let date = isValidDate(item.date) ? item.date : localDate;
    let dateHint = null;
    if (item.dateAmbiguous || item.date_ambiguous) {
      const lower = String(text || '').toLowerCase();
      if (lower.includes('parso') || lower.includes('परसों') || lower.includes('परवा')) {
        dateHint = 'parso';
      } else if (lower.includes('kal') || lower.includes('कल')) {
        dateHint = 'kal';
      }
    }

    const billRaw = Number(item.billCount ?? item.bill_count);
    const billCount = Number.isFinite(billRaw) && billRaw > 0 ? Math.min(10000, Math.round(billRaw)) : null;

    let partyName = item.partyName || item.party_name || item.customer || null;
    if (partyName) {
      partyName = String(partyName).trim().replace(/\s+/g, ' ').slice(0, 80);
      if (/^(customer|grahak|ग्राहक|गिऱ्हाईक|someone|unknown)$/i.test(partyName)) partyName = null;
    }

    out.push({
      tempId: `e${out.length + 1}`,
      kind,
      amount,
      billCount: kind === 'sale' ? billCount : null,
      partyName: kind === 'credit' || kind === 'payment' || kind === 'unknown' ? partyName : null,
      category: kind === 'expense' ? normalizeCategory(item.category) || 'other' : null,
      date,
      dateHint,
      dateUncertain: Boolean(dateHint) || Boolean(item.uncertainDate),
      amountUncertain: Boolean(item.uncertain || item.amount_uncertain),
      nameUncertain: false,
      source: String(item.source || text || '').slice(0, 500),
      note: item.note ? String(item.note).slice(0, 500) : null,
    });
  }
  return out;
}

async function extractWithLlm({ text, lang, localDate, customers }) {
  const key = apiKey();
  if (!key) throw new Error('no_api_key');
  const base = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const model = aiModel();
  const date = isValidDate(localDate) ? localDate : todayIso();
  const names = (customers || []).map((c) => c.name).slice(0, 50);

  const system = [
    'You extract bookkeeping entries for a small Indian shop.',
    'Return ONLY valid JSON with this exact shape:',
    '{"entries":[{"kind":"sale|payment|credit|expense|unknown","amount":number|null,"billCount":number|null,"partyName":string|null,"category":"electricity|rent|salary|transport|supplies|food|phone|utilities|other|null","date":"YYYY-MM-DD","dateAmbiguous":boolean,"uncertain":boolean,"source":"short quote"}]}',
    'Rules:',
    '- A sale (bikri, sales) is NEVER the same as a payment received. Keep them separate.',
    '- payment = money received from a customer (mila, jama, received).',
    '- credit = udhaar given to a customer (they owe the shop).',
    '- expense = shop spending (bijli, rent, salary, stock, etc.).',
    '- Amounts are in rupees. Convert spoken Indian numbers (dedh hazaar = 1500, paanch sau = 500, ek lakh = 100000, 6k = 6000).',
    '- If an amount is not clearly stated, use null. Never invent a number.',
    '- If the purpose is unclear, use kind "unknown".',
    '- If a customer name is not stated, use null. Never invent a name.',
    '- "kal" and "parso" are ambiguous in Hindi: set dateAmbiguous true and date to the reference date.',
    '- category is required for expenses; use "other" when unsure.',
    `- Reference date (the shop's local today): ${date}.`,
    `- Existing customer names: ${names.length ? names.join(', ') : '(none)'}.`,
    '- The transcript may be English, Hindi/Hinglish, Marathi or a mix.',
  ].join('\n');

  const response = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      max_tokens: 1200,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: `Language: ${lang}\nTranscript: ${text}` },
      ],
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`llm_http_${response.status}: ${body.slice(0, 300)}`);
  }

  const payload = await response.json();
  let content = payload?.choices?.[0]?.message?.content;
  if (Array.isArray(content)) {
    content = content.map((c) => c.text || '').join('');
  }
  if (typeof content !== 'string' || !content.trim()) throw new Error('llm_empty_response');

  let json;
  try {
    json = JSON.parse(content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''));
  } catch {
    throw new Error('llm_invalid_json');
  }

  const entries = normalizeLlmEntries(json.entries || json, { localDate: date, text });
  if (!entries.length) throw new Error('llm_no_entries');
  return { entries, model };
}

/**
 * Optional transcript cleanup. This never extracts entries — it only fixes
 * speech-engine mistakes before the normal parser runs. It is used only when
 * an API key is configured and the entry came from the browser mic.
 */
async function cleanTranscript({ text, lang, customers }) {
  const key = apiKey();
  if (!key) throw new Error('no_api_key');
  const base = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const model = aiModel();
  const names = (customers || []).map((c) => c.name).slice(0, 50);

  const system = [
    'You correct speech-to-text errors in Indian shop bookkeeping transcripts.',
    'Return ONLY valid JSON with this exact shape: {"text":"corrected transcript"}',
    'Do not translate. Do not add, remove or reinterpret any transaction.',
    'Only fix misheard words, spoken numbers and customer names.',
    'Keep the same language and script mix as the original.',
    'Common fixes: sail/cell/seal -> sale; kharach -> kharcha; aay -> income;',
    'aaye/aaya -> payment received; "six double zero" -> 6000; "6 0 0 0" -> 6000.',
    `- Existing customer names, use them when a name is a close match: ${
      names.length ? names.join(', ') : '(none)'}`,
    `- Language: ${lang}.`,
  ].join('\n');

  const response = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      max_tokens: 400,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: String(text || '').slice(0, 2000) },
      ],
    }),
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error(`cleanup_http_${response.status}`);
  const payload = await response.json();
  let content = payload?.choices?.[0]?.message?.content;
  if (Array.isArray(content)) content = content.map((c) => c.text || '').join('');
  if (typeof content !== 'string') throw new Error('cleanup_empty');
  let json;
  try {
    json = JSON.parse(content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''));
  } catch {
    throw new Error('cleanup_invalid_json');
  }
  const cleaned = String(json.text || '').trim();
  if (!cleaned || cleaned.length > 2000) throw new Error('cleanup_invalid_text');
  return { text: cleaned, model };
}

module.exports = {
  aiConfigured,
  engineInfo,
  aiModel,
  extractWithLlm,
  cleanTranscript,
  normalizeLlmEntries,
};
