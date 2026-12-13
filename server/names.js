'use strict';

// A small Devanagari -> Latin transliterator. It is intentionally simple: the
// goal is a stable identity key so "Ramesh", "रमेश" and "रमेशला" resolve to
// the same customer, not perfect Sanskrit transliteration.
const CONSONANTS = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'ng',
  'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'ny',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n',
  'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm',
  'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v',
  'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h',
};
const VOWELS = {
  'अ': 'a', 'आ': 'a', 'इ': 'i', 'ई': 'i', 'उ': 'u', 'ऊ': 'u',
  'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au',
};
const VOWEL_SIGNS = {
  'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ri',
  'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au',
};

function transliterateDevanagari(name) {
  const chars = Array.from(String(name || ''));
  let out = '';
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    if (ch === '्') {
      // Virama: drop the inherent vowel of the previous consonant.
      out = out.replace(/a$/, '');
      continue;
    }
    if (ch in VOWEL_SIGNS) {
      out = out.replace(/a$/, '') + VOWEL_SIGNS[ch];
      continue;
    }
    if (ch in CONSONANTS) {
      out += `${CONSONANTS[ch]}a`;
      continue;
    }
    if (ch in VOWELS) {
      out += VOWELS[ch];
      continue;
    }
    if (ch === 'ं' || ch === 'ँ') {
      out += 'n';
      continue;
    }
    if (ch === 'ः' || ch === '।') continue;
    out += ch;
  }
  // Hindi/Marathi schwa is dropped after a final consonant, but an explicit
  // final vowel sign (as in सुनीता) must be kept.
  const last = chars[chars.length - 1];
  if (last in CONSONANTS) out = out.replace(/a$/, '');
  return out;
}

function normalizeName(name) {
  let value = String(name || '').trim().replace(/\s+/g, ' ');
  if (/[\u0900-\u097F]/.test(value)) value = transliterateDevanagari(value);
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/aa/g, 'a')
    .replace(/\s+/g, ' ')
    .trim();
}

module.exports = { normalizeName, transliterateDevanagari };
