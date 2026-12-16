// Browser speech adapter: one recognizer turn at a time, and a speaker that resolves
// when it has finished talking. No dialogue logic lives here.
//
// listenOnce() always resolves (never rejects) with one of:
//   { status: 'ok', transcript, confidence }
//   { status: 'error', code }   code: no-speech | not-allowed | service-not-allowed |
//                                     audio-capture | network | language-not-supported |
//                                     aborted | start-failed | unsupported | <other browser code>

function getRecognitionCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function recognitionSupported() {
  return getRecognitionCtor() !== null;
}

export function synthesisSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance === 'function';
}

export function createRecognizer(config) {
  const Ctor = getRecognitionCtor();
  let active = null; // { recognition, finish }

  function listenOnce({ onInterim } = {}) {
    if (!Ctor) return Promise.resolve({ status: 'error', code: 'unsupported' });
    if (active) return Promise.resolve({ status: 'error', code: 'busy' });

    return new Promise((resolve) => {
      // A fresh object per turn, so events from an older turn can't leak into this one.
      const recognition = new Ctor();
      recognition.lang = config.lang;
      recognition.continuous = config.recognition.continuous;
      recognition.interimResults = config.recognition.interimResults;
      recognition.maxAlternatives = config.recognition.maxAlternatives;
      if (config.recognition.processLocally && 'processLocally' in recognition) {
        recognition.processLocally = true;
      }

      let finalText = '';
      let confidence = null;
      let errorCode = null;
      let settled = false;

      const watchdog = setTimeout(() => {
        errorCode = errorCode || 'no-speech';
        try { recognition.abort(); } catch { /* already stopped */ }
        finish();
      }, config.recognition.watchdogMs);

      function finish() {
        if (settled) return;
        settled = true;
        clearTimeout(watchdog);
        recognition.onresult = recognition.onerror = recognition.onend = null;
        active = null;
        const text = finalText.trim();
        if (text) resolve({ status: 'ok', transcript: text, confidence });
        else resolve({ status: 'error', code: errorCode || 'no-speech' });
      }

      recognition.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          if (result.isFinal) {
            finalText += result[0].transcript;
            confidence = result[0].confidence;
          } else {
            interim += result[0].transcript;
          }
        }
        if (onInterim) onInterim(interim || finalText);
      };
      recognition.onerror = (event) => { errorCode = event.error || 'unknown'; };
      recognition.onend = finish;

      active = { recognition, finish };
      try {
        recognition.start();
      } catch {
        errorCode = 'start-failed';
        finish();
      }
    });
  }

  // Cancel the current turn (used by Reset and by typed input). Resolves it as 'aborted'.
  function abort() {
    if (!active) return;
    const { recognition, finish } = active;
    try { recognition.abort(); } catch { /* ignore */ }
    finish();
  }

  return { listenOnce, abort, isListening: () => active !== null };
}

export function createSpeaker(config) {
  const supported = synthesisSupported();
  let voice = null;
  let voiceReady = null;
  let pending = null; // resolve function of the current speak() call
  // Chrome can drop 'end' events if the utterance is garbage-collected; keep references.
  let liveUtterances = [];

  function pickVoice() {
    const voices = window.speechSynthesis.getVoices();
    for (const lang of config.synthesis.preferredLangs) {
      const found = voices.find((v) => v.lang.replace('_', '-').toLowerCase() === lang.toLowerCase());
      if (found) return found;
    }
    return null;
  }

  function loadVoice() {
    if (!supported) return Promise.resolve(null);
    if (voiceReady) return voiceReady;
    voiceReady = new Promise((resolve) => {
      voice = pickVoice();
      if (voice || window.speechSynthesis.getVoices().length) return resolve(voice);
      const timer = setTimeout(() => resolve(null), config.synthesis.voiceLoadTimeoutMs);
      window.speechSynthesis.addEventListener('voiceschanged', () => {
        clearTimeout(timer);
        voice = pickVoice();
        resolve(voice);
      }, { once: true });
    });
    return voiceReady;
  }

  // Speaks text sentence by sentence (Chrome can cut off long utterances).
  // Resolves when finished, cancelled, or after a safety timeout.
  async function speak(text) {
    if (!supported || !text) return;
    cancel();
    await loadVoice();
    const sentences = text.match(/[^.!?]+[.!?]*/g)?.map((s) => s.trim()).filter(Boolean) || [text];

    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(safety);
        liveUtterances = [];
        if (pending === finish) pending = null;
        resolve();
      };
      pending = finish;
      // Roughly 12 characters per second plus slack, so a missing 'end' event can't hang the turn.
      const safety = setTimeout(finish, 4000 + text.length * 90);

      sentences.forEach((sentence, index) => {
        const u = new SpeechSynthesisUtterance(sentence);
        u.lang = voice?.lang || config.lang;
        if (voice) u.voice = voice;
        u.rate = config.synthesis.rate;
        u.pitch = config.synthesis.pitch;
        if (index === sentences.length - 1) {
          u.onend = finish;
        }
        u.onerror = finish;
        liveUtterances.push(u);
        window.speechSynthesis.speak(u);
      });
    });
  }

  function cancel() {
    if (!supported) return;
    window.speechSynthesis.cancel();
    if (pending) pending();
  }

  return {
    supported,
    speak,
    cancel,
    loadVoice,
    voiceName: () => (voice ? `${voice.name} (${voice.lang})` : 'browser default'),
  };
}
