// A minimal fake DOM and fake Web Speech API, just enough to load public/app.mjs in Node.
// This is a simulation of the wiring, not a real browser. Real speech needs Chrome and a microphone.

class FakeElement {
  constructor(id = '', tag = 'div') {
    this.id = id; this.tagName = tag.toUpperCase();
    this.textContent = ''; this.value = ''; this.hidden = false; this.disabled = false;
    this.className = ''; this.dataset = {}; this.children = []; this.listeners = {};
    this.href = ''; this.download = ''; this.clicked = 0;
  }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  dispatch(type) {
    const event = { type, preventDefault() {} };
    return Promise.all((this.listeners[type] || []).map((fn) => fn(event)));
  }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren() { this.children = []; }
  remove() {}
  focus() { globalThis.document.activeElement = this; }
  click() { this.clicked += 1; return this.dispatch('click'); }
  scrollIntoView() {}
  setAttribute() {}
}

// Scripted recognition: push entries to `recognitionScript` before each Speak click.
//   { transcript: '...' }   final result, then end
//   { error: 'no-speech' }  error, then end
//   { hang: true }          never ends on its own (until abort)
export const recognitionScript = [];
export const speechLog = { recognitionStarts: 0, spoken: [] };

class FakeRecognition {
  start() {
    speechLog.recognitionStarts += 1;
    const step = recognitionScript.shift() ?? { error: 'no-speech' };
    if (step.hang) return;
    setTimeout(() => {
      if (step.transcript) {
        const alt = { transcript: step.transcript, confidence: 0.9 };
        const result = Object.assign([alt], { isFinal: true });
        this.onresult?.({ resultIndex: 0, results: [result] });
      } else {
        this.onerror?.({ error: step.error });
      }
      this.onend?.();
    }, 5);
  }
  abort() { setTimeout(() => { this.onerror?.({ error: 'aborted' }); this.onend?.(); }, 1); }
  stop() { this.abort(); }
}

export function installFakeBrowser() {
  const elements = new Map();
  const document = {
    activeElement: null,
    body: new FakeElement('body', 'body'),
    created: [],
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, new FakeElement(id, id === 'typed' ? 'form' : 'div'));
      return elements.get(id);
    },
    createElement(tag) { const el = new FakeElement('', tag); this.created.push(el); return el; },
    createTextNode(text) { return { textContent: text }; },
    createRange() { return { selectNodeContents() {} }; },
  };
  const speechSynthesis = {
    getVoices: () => [{ name: 'Fake Indian English', lang: 'en-IN' }],
    speak(u) { speechLog.spoken.push(u.text); setTimeout(() => u.onend?.(), 1); },
    cancel() {},
    addEventListener() {},
  };
  class SpeechSynthesisUtterance { constructor(text) { this.text = text; } }

  const clipboard = { text: null, async writeText(t) { this.text = t; } };
  const blobs = [];
  const realCreateObjectURL = URL.createObjectURL;
  URL.createObjectURL = (blob) => { blobs.push(blob); return realCreateObjectURL(blob); };

  Object.assign(globalThis, { document, speechSynthesis, SpeechSynthesisUtterance });
  globalThis.window = globalThis;
  globalThis.window.webkitSpeechRecognition = FakeRecognition;
  globalThis.window.getSelection = () => ({ removeAllRanges() {}, addRange() {} });
  Object.defineProperty(globalThis, 'navigator', { value: { clipboard, userAgent: 'fake' }, configurable: true });

  return { el: (id) => document.getElementById(id), document, clipboard, blobs };
}

// Let timers and promise chains finish.
export const settle = (ms = 40) => new Promise((resolve) => setTimeout(resolve, ms));
