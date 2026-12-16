import { SPEECH } from '../config/speech.mjs';
import { createRecognizer, createSpeaker, recognitionSupported } from '../lib/speech.mjs';
import { scoreTranscript } from '../lib/score.mjs';
import { UTTERANCES } from './utterances.mjs';

const $ = (id) => document.getElementById(id);
const recognizer = createRecognizer(SPEECH);
const speaker = createSpeaker(SPEECH);
const results = new Map(); // id -> { transcript, pass, missing } or { error }
let busy = false;

$('lang').textContent = SPEECH.lang;
speaker.loadVoice().then(() => { $('voice').textContent = speaker.voiceName(); });

if (!recognitionSupported()) {
  $('support').hidden = false;
  $('support').textContent = 'This browser has no speech recognition. Use Chrome or Edge on desktop.';
}

function setBusy(value) {
  busy = value;
  document.querySelectorAll('button[data-speak]').forEach((b) => { b.disabled = value; });
}

// One turn: listen until recognition ends, then (and only then) speak the reply.
async function turn(statusEl) {
  if (busy) return null; // ignore double clicks
  setBusy(true);
  statusEl.textContent = 'Listening… speak now, then pause.';
  const heard = await recognizer.listenOnce({
    onInterim: (text) => { statusEl.textContent = `Hearing: ${text}`; },
  });
  let reply;
  if (heard.status === 'ok') {
    reply = `I heard: ${heard.transcript}`;
    statusEl.textContent = 'Speaking reply…';
  } else {
    reply = `Recognition ended without text. Error: ${heard.code}.`;
    statusEl.textContent = `Error: ${heard.code}`;
  }
  await speaker.speak(reply);
  statusEl.textContent = heard.status === 'ok' ? 'Done' : `Error: ${heard.code}`;
  setBusy(false);
  return { heard, reply };
}

$('free-speak').dataset.speak = '';
$('free-speak').addEventListener('click', async () => {
  const out = await turn($('free-status'));
  if (!out) return;
  $('free-final').textContent = out.heard.status === 'ok' ? out.heard.transcript : `(none: ${out.heard.code})`;
  $('free-reply').textContent = out.reply;
});

function renderRows() {
  const body = $('rows');
  body.replaceChildren();
  for (const u of UTTERANCES) {
    const r = results.get(u.id);
    const tr = document.createElement('tr');
    const cells = [
      u.id,
      `${u.say}\n(${u.kind})`,
      u.mustHear.map((o) => o[0]).join(', '),
      r ? (r.transcript ?? `(none: ${r.error})`) : '–',
      r ? (r.pass ? 'PASS' : `FAIL${r.missing?.length ? ` – missing: ${r.missing.join(', ')}` : ''}`) : '–',
    ];
    cells.forEach((text) => {
      const td = document.createElement('td');
      td.textContent = text;
      tr.append(td);
    });
    const td = document.createElement('td');
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.speak = '';
    button.disabled = busy;
    button.textContent = r ? 'Retry' : 'Speak';
    button.setAttribute('aria-label', `Speak sentence ${u.id}`);
    button.addEventListener('click', async () => {
      const out = await turn($('total'));
      if (!out) return;
      results.set(u.id, out.heard.status === 'ok'
        ? { transcript: out.heard.transcript, ...scoreTranscript(out.heard.transcript, u.mustHear) }
        : { error: out.heard.code, pass: false, missing: [] });
      renderRows();
    });
    td.append(button);
    tr.append(td);
    body.append(tr);
  }
  const passed = [...results.values()].filter((r) => r.pass).length;
  $('total').textContent = `Score: ${passed} / 10 (attempted ${results.size})`;
  $('results-md').value = toMarkdown();
}

function toMarkdown() {
  const lines = ['| # | Expected (say) | Must hear | Actual transcript | Result |', '|---|---|---|---|---|'];
  for (const u of UTTERANCES) {
    const r = results.get(u.id);
    lines.push(`| ${u.id} | ${u.say} | ${u.mustHear.map((o) => o[0]).join(', ')} | ${
      r ? (r.transcript ?? `(none: ${r.error})`) : 'not run'} | ${
      r ? (r.pass ? 'PASS' : `FAIL ${r.missing?.join(', ') || ''}`) : '–'} |`);
  }
  const passed = [...results.values()].filter((r) => r.pass).length;
  lines.push('', `Score: ${passed}/10. Browser: ${navigator.userAgent}. Lang: ${SPEECH.lang}. Voice: ${speaker.voiceName()}.`);
  return lines.join('\n');
}

$('copy').addEventListener('click', async () => {
  const text = toMarkdown();
  try {
    await navigator.clipboard.writeText(text);
    $('total').textContent += ' · copied';
  } catch {
    $('results-md').select();
  }
});

renderRows();
