'use strict';

/**
 * Natural speech for the assistant, using Microsoft Edge's read-aloud service
 * through the `node-edge-tts` package. No API key and no account are needed.
 *
 * The module is deliberately small and side-effect free at load time: if the
 * package is missing or the service cannot be reached, `speak()` rejects and
 * the browser falls back to its own speech synthesis.
 */

const LANGS = ['en', 'hi', 'mr'];

// Female voices, chosen per language. Listed with `node-edge-tts`/Edge:
// en-IN: NeerjaNeural (female), PrabhatNeural (male)
// hi-IN: SwaraNeural (female), MadhurNeural (male)
// mr-IN: AarohiNeural (female), ManoharNeural (male)
const VOICES = {
  en: 'en-IN-NeerjaNeural',
  hi: 'hi-IN-SwaraNeural',
  mr: 'mr-IN-AarohiNeural',
};

const LOCALES = { en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN' };

const MAX_TEXT = 300;
const CACHE_MAX = 200;
const TIMEOUT_MS = 4000;
const RATE_LIMIT = 60;
const RATE_WINDOW_MS = 60 * 1000;

function normalizeText(value) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

function voiceFor(lang) {
  return VOICES[LANGS.includes(lang) ? lang : 'en'];
}

function localeFor(lang) {
  return LOCALES[LANGS.includes(lang) ? lang : 'en'];
}

let EdgeTTSClass = null;

/**
 * The package is loaded lazily so the server still starts (and the browser
 * fallback still works) when the optional dependency is not installed.
 */
function loadEdgeTts() {
  if (!EdgeTTSClass) {
    EdgeTTSClass = require('node-edge-tts').EdgeTTS;
  }
  return EdgeTTSClass;
}

async function edgeSynthesize(text, lang) {
  const EdgeTTS = loadEdgeTts();
  const engine = new EdgeTTS({
    voice: voiceFor(lang),
    lang: localeFor(lang),
    timeout: TIMEOUT_MS,
  });
  const chunks = [];
  for await (const chunk of engine.streamAudio(text)) {
    if (Buffer.isBuffer(chunk)) chunks.push(chunk);
  }
  const audio = Buffer.concat(chunks);
  if (!audio.length) {
    const error = new Error('tts_empty_audio');
    error.code = 'tts_empty_audio';
    throw error;
  }
  return audio;
}

function withTimeout(promise, ms) {
  let timer = null;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const error = new Error('tts_timeout');
      error.code = 'tts_timeout';
      reject(error);
    }, ms);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

/** Tiny LRU cache so repeated phrases play without another network round trip. */
function createCache(limit = CACHE_MAX) {
  const items = new Map();
  return {
    get(key) {
      if (!items.has(key)) return null;
      const value = items.get(key);
      items.delete(key);
      items.set(key, value);
      return value;
    },
    set(key, value) {
      if (items.has(key)) items.delete(key);
      items.set(key, value);
      while (items.size > limit) {
        items.delete(items.keys().next().value);
      }
    },
    clear() {
      items.clear();
    },
    get size() {
      return items.size;
    },
  };
}

function createTtsService({
  synthesize = edgeSynthesize,
  cache = createCache(),
  now = Date.now,
  rateLimit = RATE_LIMIT,
  rateWindowMs = RATE_WINDOW_MS,
} = {}) {
  const buckets = new Map();

  function allowed(userId) {
    const key = String(userId == null ? 'guest' : userId);
    const at = now();
    const bucket = buckets.get(key);
    if (!bucket || at - bucket.start >= rateWindowMs) {
      buckets.set(key, { start: at, count: 1 });
      return true;
    }
    if (bucket.count >= rateLimit) return false;
    bucket.count += 1;
    return true;
  }

  async function speak(text, lang) {
    const clean = normalizeText(text);
    if (!clean) {
      const error = new Error('empty_text');
      error.code = 'empty_text';
      throw error;
    }
    const code = LANGS.includes(lang) ? lang : 'en';
    const phrase = clean.slice(0, MAX_TEXT);
    const key = `${code}\u0000${phrase}`;

    const cached = cache.get(key);
    if (cached) {
      return { audio: cached, lang: code, voice: voiceFor(code), cached: true };
    }

    const audio = await withTimeout(synthesize(phrase, code), TIMEOUT_MS + 400);
    if (!Buffer.isBuffer(audio) || !audio.length) {
      const error = new Error('tts_empty_audio');
      error.code = 'tts_empty_audio';
      throw error;
    }
    cache.set(key, audio);
    return { audio, lang: code, voice: voiceFor(code), cached: false };
  }

  return { speak, allowed, cache, voices: VOICES };
}

const tts = createTtsService();

module.exports = tts;
module.exports.createTtsService = createTtsService;
module.exports.createCache = createCache;
module.exports.normalizeText = normalizeText;
module.exports.voiceFor = voiceFor;
module.exports.localeFor = localeFor;
module.exports.VOICES = VOICES;
module.exports.MAX_TEXT = MAX_TEXT;
module.exports.TIMEOUT_MS = TIMEOUT_MS;
module.exports.RATE_LIMIT = RATE_LIMIT;
