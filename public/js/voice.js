const SpeechRecognition =
  typeof window !== 'undefined'
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : null;

export function voiceSupported() {
  return Boolean(SpeechRecognition);
}

/**
 * Thin wrapper around the browser Web Speech API.
 *
 * - streams interim results,
 * - stops after 3 seconds of silence *after speech was heard*,
 * - silently restarts when the browser ends the session early (Chrome does
 *   this after a short no-speech window, often in 2–5 seconds),
 * - reports mic permission and browser failures so the UI can explain them
 *   and fall back to typing.
 */
export function createRecognizer({ lang, onTranscript, onState, onEnd }) {
  if (!SpeechRecognition) {
    onEnd({ text: '', reason: 'unsupported' });
    return { start() {}, stop() {}, destroy() {} };
  }

  const recognition = new SpeechRecognition();
  recognition.lang = lang || 'en-IN';
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  let finalText = '';
  let interimText = '';
  let silenceTimer = null;
  let startTimer = null;
  let endTimer = null;
  let ended = false;
  let manual = false;
  let started = false;
  let restarts = 0;
  let restartPending = false;

  const MAX_RESTARTS = 100;
  const combined = () => `${finalText} ${interimText}`.replace(/\s+/g, ' ').trim();

  function clearTimers() {
    if (silenceTimer) window.clearTimeout(silenceTimer);
    if (startTimer) window.clearTimeout(startTimer);
    if (endTimer) window.clearTimeout(endTimer);
    silenceTimer = null;
    startTimer = null;
    endTimer = null;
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
    clearTimers();
    onState && onState('stopped');
    stopEngine();
    onEnd && onEnd({ text: combined(), reason });
  }

  function armSilence() {
    if (silenceTimer) window.clearTimeout(silenceTimer);
    silenceTimer = window.setTimeout(() => {
      if (ended) return;
      manual = true;
      emitEnd('silence');
    }, 3000);
  }

  /**
   * The browser ended the session on its own with nothing heard yet. Chrome
   * sometimes rejects start() when it is called from inside onend, so defer it
   * and retry a few times instead of giving up.
   */
  function restart(reason) {
    if (restartPending) return;
    if (ended || manual || restarts >= MAX_RESTARTS) {
      emitEnd(reason);
      return;
    }
    restartPending = true;
    restarts += 1;
    started = false;
    if (startTimer) window.clearTimeout(startTimer);
    if (silenceTimer) window.clearTimeout(silenceTimer);
    startTimer = null;
    silenceTimer = null;

    let attempts = 0;
    const attempt = () => {
      if (ended || manual) {
        restartPending = false;
        return;
      }
      try {
        recognition.start();
        restartPending = false;
      } catch {
        attempts += 1;
        if (attempts >= 4 || restarts + attempts >= MAX_RESTARTS) {
          restartPending = false;
          emitEnd('error');
          return;
        }
        window.setTimeout(attempt, 180 * attempts);
      }
    };
    window.setTimeout(attempt, 120);
  }

  recognition.onstart = () => {
    started = true;
    restartPending = false;
    onState && onState('listening');
    if (startTimer) window.clearTimeout(startTimer);
    startTimer = window.setTimeout(() => {
      if (!ended && !combined()) restart('nospeech');
    }, 12000);
  };

  recognition.onresult = (event) => {
    if (startTimer) {
      window.clearTimeout(startTimer);
      startTimer = null;
    }
    interimText = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      if (result.isFinal) finalText += ` ${result[0].transcript}`;
      else interimText += ` ${result[0].transcript}`;
    }
    finalText = finalText.replace(/\s+/g, ' ').trim();
    interimText = interimText.replace(/\s+/g, ' ').trim();
    onTranscript && onTranscript(finalText, interimText);
    armSilence();
  };

  recognition.onerror = (event) => {
    const code = event && event.error;
    if (code === 'aborted' && manual) return;
    if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture') {
      emitEnd('denied');
    } else if (code === 'no-speech') {
      restart('nospeech');
    } else if (code === 'network') {
      emitEnd('error');
    } else if (code === 'aborted') {
      if (manual) emitEnd('manual');
      else restart('auto');
    } else {
      emitEnd('error');
    }
  };

  recognition.onend = () => {
    if (ended) return;
    if (manual) {
      emitEnd('manual');
    } else if (combined()) {
      // Speech was heard; treat the browser's natural end as the stop.
      emitEnd('silence');
    } else {
      // No transcript yet — the browser cut the session short. Keep the mic on.
      restart('auto');
    }
  };

  return {
    start() {
      if (started || ended) return;
      try {
        recognition.start();
      } catch {
        emitEnd('error');
      }
    },
    stop(reason = 'manual') {
      manual = true;
      if (ended) return;
      stopEngine();
      // Some browsers do not fire onend reliably after a manual stop.
      endTimer = window.setTimeout(() => emitEnd(reason), 900);
    },
    destroy() {
      ended = true;
      clearTimers();
      try {
        recognition.abort();
      } catch {
      }
    },
  };
}
