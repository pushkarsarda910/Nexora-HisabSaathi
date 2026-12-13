'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const tts = require('../server/tts');

function fakeSynth(audio = Buffer.from('ID3 fake mp3 bytes')) {
  const calls = [];
  const synthesize = async (text, lang) => {
    calls.push({ text, lang });
    return audio;
  };
  synthesize.calls = calls;
  return synthesize;
}

test('voices are natural female voices for the three languages', () => {
  assert.equal(tts.voiceFor('en'), 'en-IN-NeerjaNeural');
  assert.equal(tts.voiceFor('hi'), 'hi-IN-SwaraNeural');
  assert.equal(tts.voiceFor('mr'), 'mr-IN-AarohiNeural');
  // Unknown languages fall back to English instead of crashing.
  assert.equal(tts.voiceFor('ta'), 'en-IN-NeerjaNeural');
  assert.equal(tts.localeFor('hi'), 'hi-IN');
  assert.equal(tts.localeFor('mr'), 'mr-IN');
});

test('text is trimmed and whitespace collapsed before it is spoken', () => {
  assert.equal(tts.normalizeText('  छह   हज़ार \n बिक्री  '), 'छह हज़ार बिक्री');
  assert.equal(tts.normalizeText(null), '');
  assert.equal(tts.normalizeText(42), '');
});

test('speak uses the natural engine once and then the cache', async () => {
  const synthesize = fakeSynth();
  const service = tts.createTtsService({ synthesize });

  const first = await service.speak('छह हज़ार की बिक्री', 'hi');
  const second = await service.speak('  छह   हज़ार की बिक्री ', 'hi');

  assert.equal(synthesize.calls.length, 1);
  assert.equal(first.cached, false);
  assert.equal(second.cached, true);
  assert.equal(first.voice, 'hi-IN-SwaraNeural');
  assert.equal(second.audio.toString(), 'ID3 fake mp3 bytes');
  assert.equal(service.cache.size, 1);
});

test('the cache is per language and per exact phrase', async () => {
  const synthesize = fakeSynth();
  const service = tts.createTtsService({ synthesize });

  await service.speak('बिक्री छह हज़ार', 'hi');
  await service.speak('बिक्री छह हज़ार', 'mr');
  await service.speak('बिक्री पाँच हज़ार', 'hi');

  assert.equal(synthesize.calls.length, 3);
  assert.equal(service.cache.size, 3);
});

test('long text is clipped to 300 characters before synthesis', async () => {
  const synthesize = fakeSynth();
  const service = tts.createTtsService({ synthesize });

  await service.speak('क'.repeat(500), 'hi');

  assert.equal(tts.MAX_TEXT, 300);
  assert.equal(synthesize.calls[0].text.length, 300);
});

test('empty text is rejected and never sent to the engine', async () => {
  const synthesize = fakeSynth();
  const service = tts.createTtsService({ synthesize });

  await assert.rejects(service.speak('   ', 'hi'), /empty_text/);
  assert.equal(synthesize.calls.length, 0);
});

test('engine failures are reported and not cached', async () => {
  const synthesize = async () => {
    throw Object.assign(new Error('boom'), { code: 'tts_timeout' });
  };
  const service = tts.createTtsService({ synthesize });

  await assert.rejects(service.speak('बिक्री', 'hi'), /boom/);
  assert.equal(service.cache.size, 0);
});

test('empty audio from the engine is treated as a failure', async () => {
  const service = tts.createTtsService({ synthesize: async () => Buffer.alloc(0) });
  await assert.rejects(service.speak('बिक्री', 'hi'), /tts_empty_audio/);
  assert.equal(service.cache.size, 0);
});

test('the cache keeps only 200 phrases, dropping the oldest', () => {
  const cache = tts.createCache(200);
  for (let i = 0; i < 205; i += 1) cache.set(`phrase-${i}`, i);

  assert.equal(cache.size, 200);
  assert.equal(cache.get('phrase-0'), null);
  assert.equal(cache.get('phrase-4'), null);
  assert.equal(cache.get('phrase-5'), 5);
});

test('a user gets 60 spoken phrases a minute', () => {
  let now = 1000;
  const service = tts.createTtsService({
    synthesize: async () => Buffer.from('audio'),
    now: () => now,
  });

  for (let i = 0; i < 60; i += 1) assert.equal(service.allowed(7), true, `request ${i + 1}`);
  assert.equal(service.allowed(7), false);
  assert.equal(service.allowed(8), true, 'other users keep their own allowance');

  now += 60 * 1000;
  assert.equal(service.allowed(7), true);
});

test('the browser-facing limit and voices are exported', () => {
  assert.equal(tts.RATE_LIMIT, 60);
  assert.equal(tts.TIMEOUT_MS, 4000);
  assert.deepEqual(tts.VOICES, {
    en: 'en-IN-NeerjaNeural',
    hi: 'hi-IN-SwaraNeural',
    mr: 'mr-IN-AarohiNeural',
  });
});
