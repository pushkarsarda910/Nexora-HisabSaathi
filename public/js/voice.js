const SpeechRecognition =
  typeof window !== 'undefined'
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : null;

export function voiceSupported() {
  return Boolean(SpeechRecognition);
}

/** Sentence pieces are compared without case/punctuation for de-duplication. */
function cleanWord(word) {
  return String(word || '')
    .toLocaleLowerCase()
    .replace(/[.,!?;:।]+$/g, '');
}

/**
 * Appends `addition` to `existing` without repeating words that the speech
 * engine re-sends after a restart. Chrome sometimes finalises the last interim
 * words again in the next session; a plain `+=` produced "6000 6000".
 */
function appendTranscript(existing, addition) {
  const base = String(existing || '').replace(/\s+/g, ' ').trim();
  const add = String(addition || '').replace(/\s+/g, ' ').trim();
  if (!add) return base;
  if (!base) return add;

  const baseWords = base.split(' ');
  const addWords = add.split(' ');
  const max = Math.min(baseWords.length, addWords.length, 12);

  let overlap = 0;
  for (let size = max; size >= 2; size -= 1) {
    let same = true;
    for (let i = 0; i < size; i += 1) {
      if (cleanWord(baseWords[baseWords.length - size + i]) !== cleanWord(addWords[i])) {
        same = false;
        break;
      }
    }
    if (same) {
      overlap = size;
      break;
    }
  }

  const rest = addWords.slice(overlap);
  return rest.length ? `${base} ${rest.join(' ')}` : base;
}

/**
 * Continuous dictation wrapper around the browser Web Speech API.
 *
 * Chrome stops a `continuous = true` session after roughly two seconds without
 * speech (and after about a minute even while someone talks). The old code
 * treated that forced `onend` as "the user has finished", which switched the
 * mic off after ~2 seconds and dropped the rest of the sentence.
 *
 * This version:
 * - restarts the engine transparently whenever the browser ends the session,
 * - keeps and de-duplicates text across those restarts (even words Chrome had
 *   only reported as interim),
 * - stops only after a real pause (4s by default) or when the user taps stop,
 * - stops gracefully so the final words are still finalised,
 * - retries transient `no-speech` / `network` failures instead of giving up.
 */
export function createRecognizer({
  lang,
  onTranscript,
  onState,
  onEnd,
  silenceMs = 1800,
  noSpeechMs = 20000,
} = {}) {
  if (!SpeechRecognition) {
    onEnd && onEnd({ text: '', reason: 'unsupported' });
    return { start() {}, stop() {}, destroy() {} };
  }

  const recognition = new SpeechRecognition();
  recognition.lang = lang === 'mr-IN' ? 'hi-IN' : (lang || 'en-IN');
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  const MAX_RESTARTS = 1000;
  const RESTART_BASE_MS = 40;
  const RESTART_MAX_MS = 1500;
  const FINISH_GRACE_MS = 400;

  let finalText = '';
  let interimText = '';
  let ended = false;
  let manual = false;
  let paused = false;
  let stopReason = 'manual';
  let running = false;
  let restarting = false;
  let restartTimer = null;
  let watchdogTimer = null;
  let endTimer = null;
  let startedAt = Date.now();
  let startCallAt = 0;
  let onStartAt = 0;
  let firstResultLogged = false;
  let lastSpeechAt = Date.now();
  let restarts = 0;
  let restartAttempts = 0;
  let networkFailures = 0;

  const combined = () =>
    `${finalText} ${interimText}`.replace(/\s+/g, ' ').trim();
  const hasSpeech = () => Boolean(finalText || interimText);

  function clearEndTimer() {
    if (endTimer) window.clearTimeout(endTimer);
    endTimer = null;
  }

  function clearRestartTimer() {
    if (restartTimer) window.clearTimeout(restartTimer);
    restartTimer = null;
    restarting = false;
  }

  function stopWatchdog() {
    if (watchdogTimer) window.clearInterval(watchdogTimer);
    watchdogTimer = null;
  }

  function clearTimers() {
    clearEndTimer();
    clearRestartTimer();
    stopWatchdog();
  }

  function stopEngine() {
    try {
      recognition.stop();
    } catch {
      // already stopped
    }
  }

  function emitEnd(reason) {
    if (ended) return;
    ended = true;
    manual = true;
    clearTimers();
    onState && onState('stopped');
    stopEngine();
    onEnd && onEnd({ text: combined(), reason });
  }

  /**
   * Keeps text that Chrome reported as interim but never got to finalise
   * before it cut the session.
   */
  function commitInterim() {
    if (!interimText) return;
    finalText = appendTranscript(finalText, interimText);
    interimText = '';
    onTranscript && onTranscript(finalText, '');
  }

  function notifyTranscript() {
    onTranscript && onTranscript(finalText, interimText);
  }

  /**
   * Graceful stop: `recognition.stop()` lets Chrome deliver the final result
   * for the last spoken words. If the browser never fires `onend`, the fallback
   * timer ends the session anyway.
   */
  function finish(reason) {
    if (ended || manual) return;
    manual = true;
    stopReason = reason;
    stopWatchdog();
    clearRestartTimer();

    if (!running) {
      emitEnd(reason);
      return;
    }

    stopEngine();
    clearEndTimer();
    endTimer = window.setTimeout(() => emitEnd(reason), FINISH_GRACE_MS);
  }

  /**
   * Restarts the browser session after Chrome ended it on its own. The silence
   * watchdog is deliberately *not* reset here, otherwise every forced restart
   * would postpone the auto-stop forever.
   */
  function restart() {
    if (ended || manual || restarting || restartTimer) return;
    if (restarts >= MAX_RESTARTS) {
      emitEnd('error');
      return;
    }

    restarts += 1;
    restartAttempts += 1;
    const delay = Math.min(
      RESTART_BASE_MS + (restartAttempts - 1) * 140,
      RESTART_MAX_MS
    );

    restarting = true;
    restartTimer = window.setTimeout(() => {
      restartTimer = null;
      restarting = false;
      if (ended || manual) return;

      try {
        recognition.start();
      } catch (err) {
        if (err && (err.name === 'NotAllowedError' || err.name === 'SecurityError')) {
          emitEnd('denied');
          return;
        }
        // Chrome refuses start() for a short moment after the previous
        // session ended (InvalidStateError). Back off and try again.
        if (restartAttempts >= 12) {
          emitEnd('error');
          return;
        }
        restart();
      }
    }, delay);
  }

  function watch() {
    if (watchdogTimer) window.clearInterval(watchdogTimer);
    startedAt = Date.now();
    lastSpeechAt = Date.now();
    watchdogTimer = window.setInterval(() => {
      if (ended || manual || paused) return;
      const now = Date.now();
      if (hasSpeech()) {
        if (now - lastSpeechAt >= silenceMs) finish('silence');
      } else if (now - startedAt >= noSpeechMs) {
        finish('nospeech');
      }
    }, 400);
  }

  recognition.onstart = () => {
    if (ended) {
      try {
        recognition.abort();
      } catch {
        // already gone
      }
      return;
    }
    running = true;
    restartAttempts = 0;
    onStartAt = performance.now();
    if (startCallAt) {
      console.log(`[voice] start()->onstart: ${Math.round(onStartAt - startCallAt)}ms`);
    }
    onState && onState('listening');
  };

  recognition.onaudiostart = () => {
    if (ended) return;
    running = true;
  };

  recognition.onresult = (event) => {
    if (ended) return;
    if (!firstResultLogged && onStartAt) {
      firstResultLogged = true;
      console.log(`[voice] onstart->firstResult: ${Math.round(performance.now() - onStartAt)}ms`);
    }

    const finalChunks = [];
    interimText = '';

    for (let i = 0; i < event.results.length; i += 1) {
      const result = event.results[i];
      if (result.isFinal) {
        // Only append results that were not already consumed in earlier
        // events of this same browser session.
        if (i >= event.resultIndex) finalChunks.push(result[0].transcript);
      } else {
        interimText += ` ${result[0].transcript}`;
      }
    }

    if (finalChunks.length) {
      finalText = appendTranscript(finalText, finalChunks.join(' '));
    }
    interimText = interimText.replace(/\s+/g, ' ').trim();

    lastSpeechAt = Date.now();
    networkFailures = 0;
    restartAttempts = 0;
    notifyTranscript();
  };

  recognition.onerror = (event) => {
    if (ended) return;
    if (paused) return;
    const code = event && event.error;

    if (code === 'aborted') {
      // A manual stop or a browser restart follows; `onend` handles both.
      return;
    }

    if (code === 'no-speech') {
      // Very common with continuous mode. `onend` restarts the session; the
      // watchdog above decides when the user really gave up speaking.
      return;
    }

    if (code === 'network') {
      networkFailures += 1;
      if (networkFailures >= 6) {
        // Chrome's speech service needs the network. After several failed
        // retries, keep whatever was already transcribed instead of losing it.
        if (hasSpeech()) finish('silence');
        else emitEnd('error');
      }
      // Otherwise `onend` restarts with backoff; the transcript is safe.
      return;
    }

    if (
      code === 'not-allowed' ||
      code === 'service-not-allowed' ||
      code === 'audio-capture' ||
      code === 'language-not-supported'
    ) {
      emitEnd('denied');
      return;
    }

    emitEnd('error');
  };

  recognition.onend = () => {
    running = false;
    if (ended) return;

    // Stopped only so the assistant can speak; resume() restarts the engine.
    if (paused) return;

    if (manual) {
      emitEnd(stopReason);
      return;
    }

    // Chrome ended the session by itself. Preserve everything heard so far
    // and immediately start listening again.
    commitInterim();
    restart();
  };

  return {
    start() {
      if (ended || running) return;
      try {
        startCallAt = performance.now();
        firstResultLogged = false;
        recognition.start();
        watch();
      } catch (err) {
        const denied =
          err && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
        emitEnd(denied ? 'denied' : 'error');
      }
    },
    stop(reason = 'manual') {
      finish(reason);
    },
    /** Stop the engine for a moment without ending the dictation session. */
    pause() {
      if (ended || paused) return;
      paused = true;
      clearRestartTimer();
      stopWatchdog();
      stopEngine();
      onState && onState('paused');
    },
    /** Start listening again exactly where the transcript was left. */
    resume() {
      if (ended || !paused) return;
      paused = false;
      startedAt = Date.now();
      lastSpeechAt = Date.now();
      if (running) return;
      try {
        startCallAt = performance.now();
        recognition.start();
        watch();
      } catch {
        restart();
      }
    },
    destroy() {
      ended = true;
      manual = true;
      clearTimers();
      try {
        recognition.abort();
      } catch {
        // nothing to abort
      }
    },
  };
}
