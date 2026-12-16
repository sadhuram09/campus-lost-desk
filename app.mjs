// UI wiring: connects buttons and the typed box to the dialogue, and the dialogue to speech.
// Turn rule: listen until recognition ends, then speak the reply, and never listen while speaking.

import { SPEECH } from './config/speech.mjs';
import { PROMPTS, FIELDS } from './prompts/dialogue.mjs';
import { createState, start, handle, confirmedReportDraft } from './lib/dialogue.mjs';
import { formatReport, reportFilename } from './lib/report.mjs';
import { createRecognizer, createSpeaker, recognitionSupported } from './lib/speech.mjs';

const $ = (id) => document.getElementById(id);
const ui = {
  start: $('start'), speak: $('speak'), reset: $('reset'), status: $('status'),
  heard: $('heard'), said: $('said'), typed: $('typed'), typedInput: $('typed-input'),
  phase: $('phase'), log: $('log'), support: $('support'),
  report: $('report'), reportBox: $('report-box'), reportEmpty: $('report-empty'), reportStale: $('report-stale'),
  copy: $('copy'), download: $('download'),
};

const recognizer = createRecognizer(SPEECH);
const speaker = createSpeaker(SPEECH);

let state = createState();
let busy = false;        // true while listening or speaking
// Every action takes a new epoch. An async step that finishes after Reset or after a typed
// answer sees a newer epoch and stops, so stale speech events can't change the draft.
let epoch = 0;
const micSupported = recognitionSupported();

// ---------- rendering ----------

function setStatus(text) { ui.status.textContent = text; }

function addLog(who, text) {
  const li = document.createElement('li');
  const name = document.createElement('span');
  name.className = 'who';
  name.textContent = `${who}:`;
  li.append(name, document.createTextNode(text));
  ui.log.append(li);
  li.scrollIntoView({ block: 'nearest' });
}

function phaseText() {
  switch (state.phase) {
    case 'idle': return 'Not started';
    case 'capture': return `Asking for: ${FIELDS[state.pendingField].label}`;
    case 'review': return 'Review: say "confirm", or a change such as "change the location to …"';
    case 'choose_field': return 'Which part should change?';
    case 'new_value': return `Waiting for the new ${FIELDS[state.pendingField].label}`;
    case 'confirmed': return 'Confirmed';
    default: return '';
  }
}

function render() {
  for (const field of ['item', 'detail', 'location', 'time']) {
    const value = state.draft[field];
    const asking = (state.phase === 'capture' || state.phase === 'new_value') && state.pendingField === field;
    $(`f-${field}`).textContent = (value ?? '–') + (asking ? '  ← asking now' : '');
  }
  ui.phase.textContent = phaseText();

  const draft = confirmedReportDraft(state);
  if (draft) {
    ui.report.textContent = formatReport(draft, { preparedAt: state.confirmedAt });
  } else {
    ui.report.textContent = '';
  }
  ui.reportBox.hidden = !draft;
  ui.reportEmpty.hidden = Boolean(draft) || state.needsReconfirm;
  ui.reportStale.hidden = !state.needsReconfirm;

  ui.start.disabled = busy || state.phase !== 'idle';
  ui.speak.disabled = busy || state.phase === 'idle' || !micSupported;
  ui.speak.textContent = busy && recognizer.isListening() ? 'Listening…' : 'Speak';
}

function setBusy(value) { busy = value; render(); }

// Speak a reply (if the browser can) and report whether this action is still current.
async function sayAloud(text, myEpoch) {
  ui.said.textContent = text;
  addLog('App', text);
  if (speaker.supported) {
    setStatus('Speaking… (the microphone is off while the app talks)');
    await speaker.speak(text);
  }
  return myEpoch === epoch;
}

function idleStatus() {
  if (state.phase === 'confirmed') return 'Report ready. Copy or download it below.';
  return micSupported ? 'Press Speak and answer, or type below.' : 'Type your answer below.';
}

// ---------- actions ----------

async function runTurn(text, source, myEpoch) {
  addLog(source === 'voice' ? 'You (spoken)' : 'You (typed)', text);
  const result = handle(state, text, { now: new Date() });
  state = result.state;
  render();
  if (!(await sayAloud(result.say, myEpoch))) return;
  setBusy(false);
  setStatus(idleStatus());
}

ui.start.addEventListener('click', async () => {
  if (busy || state.phase !== 'idle') return;
  const myEpoch = ++epoch;
  const result = start(state);
  state = result.state;
  setBusy(true);
  if (!(await sayAloud(result.say, myEpoch))) return;
  setBusy(false);
  setStatus(idleStatus());
  (micSupported ? ui.speak : ui.typedInput).focus();
});

ui.speak.addEventListener('click', async () => {
  if (busy || state.phase === 'idle' || !micSupported) return; // double clicks land here
  const myEpoch = ++epoch;
  setBusy(true);
  setStatus('Listening… speak now, then pause.');
  ui.heard.textContent = '…';

  const listening = recognizer.listenOnce({
    onInterim: (text) => { if (myEpoch === epoch) ui.heard.textContent = `${text} …`; },
  });
  render(); // button now reads "Listening…"
  const heard = await listening;
  if (myEpoch !== epoch) return; // reset or typed input took over

  if (heard.status === 'ok') {
    ui.heard.textContent = heard.transcript;
    await runTurn(heard.transcript, 'voice', myEpoch);
    return;
  }

  ui.heard.textContent = '(nothing recognised)';
  const message = PROMPTS.recovery[heard.code] ?? PROMPTS.recovery.default;
  render();
  if (!(await sayAloud(message, myEpoch))) return;
  setBusy(false);
  setStatus(`Speech problem: ${heard.code}. ${micSupported ? 'Try Speak again or type below.' : ''}`);
  if (['not-allowed', 'service-not-allowed', 'language-not-supported', 'audio-capture'].includes(heard.code)) {
    ui.typedInput.focus();
  }
});

// Typed input goes through the same dialogue. It also interrupts listening or speaking,
// so a student can always recover by typing.
ui.typed.addEventListener('submit', async (event) => {
  event.preventDefault();
  const text = ui.typedInput.value.trim();
  if (!text) return;
  const myEpoch = ++epoch;
  recognizer.abort();
  speaker.cancel();
  ui.typedInput.value = '';
  ui.heard.textContent = `(typed) ${text}`;
  setBusy(true);
  await runTurn(text, 'typed', myEpoch);
  if (myEpoch === epoch) ui.typedInput.focus();
});

ui.reset.addEventListener('click', () => {
  ++epoch;
  recognizer.abort();
  speaker.cancel();
  state = createState();
  busy = false;
  ui.log.replaceChildren();
  ui.heard.textContent = '–';
  ui.said.textContent = '–';
  ui.typedInput.value = '';
  render();
  setStatus('Draft cleared. Press Start to begin again.');
  ui.start.focus();
});

ui.copy.addEventListener('click', async () => {
  const text = ui.report.textContent;
  try {
    await navigator.clipboard.writeText(text);
    setStatus('Report copied.');
  } catch {
    // Clipboard blocked: select the text so the student can press Ctrl+C.
    const range = document.createRange();
    range.selectNodeContents(ui.report);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    setStatus('Copy was blocked. The report is selected: press Ctrl+C.');
  }
});

ui.download.addEventListener('click', () => {
  if (!confirmedReportDraft(state)) return;
  const blob = new Blob([ui.report.textContent], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = reportFilename(state.confirmedAt);
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  setStatus('Report downloaded.');
});

// ---------- startup ----------

const warnings = [];
if (!micSupported) warnings.push(PROMPTS.recovery.unsupported);
if (!speaker.supported) warnings.push("This browser can't speak, so replies are shown as text only.");
if (warnings.length) {
  ui.support.hidden = false;
  ui.support.textContent = warnings.join(' ');
}
speaker.loadVoice();
render();
