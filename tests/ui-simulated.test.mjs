// Loads the real public/app.mjs against a fake DOM and fake speech objects.
// Simulated wiring check only. It does not prove Chrome or a microphone behave this way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installFakeBrowser, recognitionScript, speechLog, settle } from './helpers/fake-browser.mjs';
import { PROMPTS } from '../public/prompts/dialogue.mjs';

const fake = installFakeBrowser();
const { el } = fake;
await import('../public/app.mjs');

async function type(text) {
  el('typed-input').value = text;
  await el('typed').dispatch('submit');
  await settle();
}
async function speak(step) {
  recognitionScript.push(step);
  el('speak').click();
  await settle();
}
const field = (name) => el(`f-${name}`).textContent;

test('typed path: start, capture, correct, confirm, copy, download, edit, re-confirm, reset', async () => {
  await el('start').click();
  await settle();
  assert.ok(el('said').textContent.startsWith(PROMPTS.greeting));
  assert.equal(el('start').disabled, true);

  await type('a black backpack with a red keychain');
  assert.equal(field('item'), 'black backpack');
  assert.equal(field('detail'), 'a red keychain');
  await type('near the library');
  await type('around four yesterday');
  assert.match(el('phase').textContent, /^Review/);
  assert.ok(el('said').textContent.includes('Last seen: near the library'));

  await type('change the location to the second-floor library');
  assert.equal(field('location'), 'the second-floor library');
  assert.equal(field('item'), 'black backpack');
  assert.equal(el('report-box').hidden, true, 'no report before confirmation');

  await type('confirm');
  assert.equal(el('report-box').hidden, false);
  const report = el('report').textContent;
  assert.match(report, /Last seen: +the second-floor library/);

  await el('copy').click();
  await settle();
  assert.equal(fake.clipboard.text, report);

  await el('download').click();
  const link = fake.document.created.filter((n) => n.tagName === 'A').at(-1);
  assert.match(link.download, /^lost-item-report-\d{4}-\d{2}-\d{2}-\d{4}\.txt$/);
  assert.equal(link.clicked, 1);
  assert.equal(await fake.blobs.at(-1).text(), report);

  await type('change the time to around five');
  assert.equal(el('report-box').hidden, true, 'edited report is hidden');
  assert.equal(el('report-stale').hidden, false, 'stale notice shown');
  await type('yes');
  assert.equal(el('report-box').hidden, false);
  assert.match(el('report').textContent, /Approximate time: +around five/);

  await el('reset').click();
  await settle();
  for (const f of ['item', 'detail', 'location', 'time']) assert.equal(field(f), '–');
  assert.equal(el('report-box').hidden, true);
  assert.equal(el('start').disabled, false);
  assert.equal(el('log').children.length, 0);
});

test('voice path: final transcript drives the dialogue; double click starts one recognition', async () => {
  await el('start').click();
  await settle();
  const before = speechLog.recognitionStarts;
  recognitionScript.push({ transcript: 'my blue water bottle' });
  el('speak').click();
  el('speak').click(); // second click while listening must be ignored
  await settle();
  assert.equal(speechLog.recognitionStarts - before, 1);
  assert.equal(el('heard').textContent, 'my blue water bottle');
  assert.equal(field('item'), 'blue water bottle');
});

test('voice path: silence and permission denial keep the draft and show recovery text', async () => {
  await speak({ error: 'no-speech' });
  assert.equal(el('said').textContent, PROMPTS.recovery['no-speech']);
  assert.equal(field('item'), 'blue water bottle');

  await speak({ error: 'not-allowed' });
  assert.equal(el('said').textContent, PROMPTS.recovery['not-allowed']);
  assert.equal(fake.document.activeElement, el('typed-input'), 'focus moves to typed input');

  await speak({ error: 'network' });
  assert.equal(el('said').textContent, PROMPTS.recovery.network);
  assert.equal(el('speak').disabled, false, 'can try speaking again');
  assert.equal(field('item'), 'blue water bottle');
});

test('typed answer while listening takes over and the aborted listen is ignored', async () => {
  recognitionScript.push({ hang: true });
  el('speak').click();
  await settle(5);
  await type('a dent on the cap');
  await settle();
  assert.equal(field('detail'), 'a dent on the cap');
  assert.equal(el('said').textContent, PROMPTS.ask.location, 'no stale "listening stopped" message');
  assert.equal(el('speak').disabled, false);
});

test('reset during listening drops the stale recognition result', async () => {
  recognitionScript.push({ hang: true });
  el('speak').click();
  await settle(5);
  await el('reset').click();
  await settle();
  for (const f of ['item', 'detail', 'location', 'time']) assert.equal(field(f), '–');
  assert.equal(el('said').textContent, '–', 'nothing spoken after reset');
  assert.equal(el('log').children.length, 0, 'no stale log entries');
  assert.equal(el('phase').textContent, 'Not started');
  assert.equal(el('speak').disabled, true);
  assert.equal(el('start').disabled, false);
});

test('mic-run regressions through the UI: conflicting time and messy item fix never reach the report', async () => {
  await el('start').click();
  await settle();
  await type('a black backpack');
  await type('red star keychain on the zip');
  await type('near the library');
  await speak({ transcript: "tomorrow's Early this morning around 10:00" });
  assert.match(el('said').textContent, /mentions today and tomorrow/);
  assert.equal(field('time'), '–  ← asking now');
  await speak({ transcript: 'around ten this morning' });
  assert.equal(field('time'), 'around ten this morning');

  await speak({ transcript: 'Change the item to umbrella not a umbrella and yeah after that comfortable' });
  assert.equal(field('item'), 'black backpack  ← asking now', 'old item kept while asking');
  assert.equal(el('phase').textContent, 'Waiting for the new item');
  await speak({ transcript: 'umbrella' });
  await speak({ transcript: 'yes confirm' });
  const report = el('report').textContent;
  assert.equal(el('report-box').hidden, false);
  assert.match(report, /Item: +umbrella\n/);
  assert.match(report, /Approximate time: +around ten this morning/);
  assert.doesNotMatch(report, /tomorrow|not a umbrella/i);
});

test('two-field correction through the UI: nothing changes until one field is chosen', async () => {
  await el('reset').click();
  await settle();
  await el('start').click();
  await settle();
  for (const answer of ['a black backpack', 'red keychain', 'near the library', 'around four yesterday']) {
    await type(answer);
  }
  await speak({ transcript: 'change the item to a water bottle and last seen to nearby classroom' });
  assert.equal(el('said').textContent,
    'I heard changes to the item and where you last saw it. Which would you like to change first?');
  assert.equal(field('item'), 'black backpack');
  assert.equal(field('location'), 'near the library');
  await speak({ transcript: 'item' });
  await speak({ transcript: 'a water bottle' });
  assert.equal(field('item'), 'water bottle');
  assert.equal(field('location'), 'near the library');
  assert.match(el('said').textContent, /Item: water bottle\. .*Last seen: near the library\./);
});

test('trial regression through the UI: vague field command changes nothing, explicit one fixes it', async () => {
  // Continues from the previous test's review state.
  await speak({ transcript: 'change the item to a water bottle and last seen to nearby classroom' });
  const item = field('item');
  await speak({ transcript: 'change the last thing to library' });
  assert.equal(field('item'), item);
  assert.equal(field('location'), 'near the library');
  assert.equal(el('said').textContent, PROMPTS.askWhichField);
  await speak({ transcript: 'change the location to library' });
  assert.equal(field('location'), 'library');
  assert.equal(field('item'), item);
});
