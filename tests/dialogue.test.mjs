// Run with: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, start, handle, confirmedReportDraft, isConfirmation, parseCorrection, redactNumbers,
  fieldNamedExactly,
} from '../public/lib/dialogue.mjs';
import { formatReport, reportFilename } from '../public/lib/report.mjs';
import { PROMPTS } from '../public/prompts/dialogue.mjs';

const NOW = new Date(2026, 11, 16, 20, 15); // local time, so output does not depend on time zone

// Runs a list of student turns from a fresh start and returns every step.
function run(turns, state = start().state) {
  const steps = [];
  for (const text of turns) {
    const result = handle(state, text, { now: NOW });
    steps.push(result);
    state = result.state;
  }
  return { state, steps, last: steps.at(-1) };
}

const FILLED = ['a black backpack', 'red star keychain on the zip', 'near the library, I think',
  'around four yesterday'];

test('start asks for the item first', () => {
  const { state, say } = start();
  assert.equal(state.phase, 'capture');
  assert.equal(state.pendingField, 'item');
  assert.ok(say.endsWith(PROMPTS.ask.item));
});

test('captures four fields in order and keeps uncertain wording', () => {
  const { state, last } = run(FILLED);
  assert.equal(state.phase, 'review');
  assert.deepEqual(state.draft, {
    item: 'black backpack',
    detail: 'red star keychain on the zip',
    location: 'near the library, I think',
    time: 'around four yesterday',
  });
  assert.ok(last.say.startsWith(PROMPTS.readback(state.draft)), 'readback comes from the same draft');
});

test('item answer with "with ..." fills the detail and skips that question', () => {
  const { state, last } = run(['I lost my black backpack with a red keychain']);
  assert.equal(state.draft.item, 'black backpack');
  assert.equal(state.draft.detail, 'a red keychain');
  assert.equal(state.pendingField, 'location');
  assert.ok(last.say.includes(PROMPTS.ask.location));
});

test('early confirmation during capture is refused and nothing is stored', () => {
  const { state, steps } = run(['a water bottle', 'yes confirm']);
  assert.equal(steps[1].event, 'early_confirm');
  assert.equal(state.phase, 'capture');
  assert.equal(state.pendingField, 'detail');
  assert.equal(state.draft.detail, null);
  assert.equal(confirmedReportDraft(state), null);
});

test('scoped correction changes only the named field', () => {
  const before = run(FILLED).state;
  const { state, last } = run(['change the location to the second-floor library'], before);
  assert.equal(last.event, 'corrected');
  assert.equal(state.draft.location, 'the second-floor library');
  for (const f of ['item', 'detail', 'time']) assert.equal(state.draft[f], before.draft[f]);
  assert.ok(last.say.includes(PROMPTS.readback(state.draft)), 'revised draft is read back');
});

test('"change location" then a separate answer', () => {
  const before = run(FILLED).state;
  const { state, steps } = run(['No, change location.', 'Block C canteen'], before);
  assert.equal(steps[0].state.phase, 'new_value');
  assert.equal(steps[0].state.pendingField, 'location');
  assert.equal(state.phase, 'review');
  assert.equal(state.draft.location, 'Block C canteen');
  assert.equal(state.draft.time, before.draft.time);
});

test('ambiguous correction asks which field, then applies the held value', () => {
  const before = run(FILLED).state;
  const { state, steps } = run(['change the colour to black', 'the detail'], before);
  assert.equal(steps[0].event, 'ambiguous');
  assert.equal(steps[0].say, PROMPTS.askWhichField);
  assert.equal(steps[0].state.draft.detail, before.draft.detail, 'nothing changes while ambiguous');
  assert.equal(state.draft.detail, 'black');
  assert.equal(state.draft.item, before.draft.item);
});

test('"it was ..." and two-field requests are treated as ambiguous', () => {
  const before = run(FILLED).state;
  assert.equal(run(['it was the canteen'], before).last.event, 'ambiguous');
  const multi = run(['change the location and time'], before).last;
  assert.equal(multi.say, PROMPTS.askWhichFieldOneAtATime);
  const plainNo = run(['no'], before).last;
  assert.equal(plainNo.say, PROMPTS.askWhichField);
});

test('unrelated speech during review changes nothing', () => {
  const before = run(FILLED).state;
  const { state, last } = run(['the right wing'], before);
  assert.equal(last.event, 'help');
  assert.deepEqual(state.draft, before.draft);
});

test('confirmation produces a report from the confirmed draft', () => {
  const { state, last } = run([...FILLED, 'yes, confirm']);
  assert.equal(last.event, 'confirmed');
  const draft = confirmedReportDraft(state);
  const report = formatReport(draft, { preparedAt: state.confirmedAt });
  assert.match(report, /^LOST ITEM REPORT/);
  assert.match(report, /Prepared by the student on 16 Dec 2026, 20:15/);
  assert.match(report, /Item: +black backpack/);
  assert.match(report, /Last seen: +near the library, I think/);
  assert.match(report, /has not been sent to anyone/);
  assert.doesNotMatch(report, /submitted|received|found your/i);
  assert.equal(reportFilename(state.confirmedAt), 'lost-item-report-2026-12-16-2015.txt');
});

test('corrected report output reflects the correction', () => {
  const { state } = run([...FILLED, 'change the time to around five', 'confirm']);
  const report = formatReport(confirmedReportDraft(state), { preparedAt: state.confirmedAt });
  assert.match(report, /Approximate time: +around five/);
  assert.doesNotMatch(report, /around four yesterday/);
});

test('editing after confirmation invalidates the report until confirmed again', () => {
  const confirmed = run([...FILLED, 'confirm']).state;
  assert.ok(confirmedReportDraft(confirmed));

  const edited = run(['change the location to the main gate'], confirmed);
  assert.equal(confirmedReportDraft(edited.state), null, 'old report is gone');
  assert.equal(edited.state.phase, 'review');
  assert.ok(edited.last.say.includes(PROMPTS.editedAfterConfirm));

  const reconfirmed = run(['yes'], edited.state);
  const draft = confirmedReportDraft(reconfirmed.state);
  assert.equal(draft.location, 'the main gate');
  assert.equal(reconfirmed.state.needsReconfirm, false);
});

test('starting a field-only edit after confirmation also invalidates the report', () => {
  const confirmed = run([...FILLED, 'confirm']).state;
  const { state } = run(['change the time'], confirmed);
  assert.equal(state.phase, 'new_value');
  assert.equal(confirmedReportDraft(state), null);
});

test('reset clears the draft and the report', () => {
  const confirmed = run([...FILLED, 'confirm']).state;
  const fresh = createState();
  assert.equal(fresh.phase, 'idle');
  assert.deepEqual(fresh.draft, { item: null, detail: null, location: null, time: null });
  assert.equal(confirmedReportDraft(fresh), null);
  assert.notEqual(confirmed, fresh);
  // A typed answer before Start begins a new session instead of failing.
  const first = handle(fresh, 'my phone', { now: NOW });
  assert.equal(first.state.draft.item, 'phone');
  assert.ok(first.say.startsWith(PROMPTS.greeting));
});

test('long numbers are removed and the student is told why', () => {
  const { state, last } = run(['a wallet', 'student ID 2023 0045 6789 inside']);
  assert.equal(state.draft.detail, 'student ID [number removed] inside');
  assert.ok(last.say.includes(PROMPTS.numberRemoved));
  assert.equal(redactNumbers('around 4:30').removed, false);
});

test('empty answers and empty new values re-ask without losing the draft', () => {
  const before = run(FILLED).state;
  const empty = run(['   '], run(['a phone']).state).last;
  assert.equal(empty.event, 'empty');
  const { state } = run(['change location', ''], before);
  assert.equal(state.phase, 'new_value');
  assert.deepEqual(state.draft, before.draft);
});

test('confirmation detector only accepts whole confirmations', () => {
  for (const t of ['yes', 'Yes, confirm.', "that's right", 'it is correct', 'looks good']) {
    assert.equal(isConfirmation(t), true, t);
  }
  for (const t of ['no', 'not correct', 'the right wing', 'yes but change the time', 'okay', '']) {
    assert.equal(isConfirmation(t), false, t);
  }
});

test('correction parser', () => {
  assert.deepEqual(parseCorrection('Change the location to the second-floor library.'),
    { kind: 'field', field: 'location', value: 'the second-floor library' });
  assert.deepEqual(parseCorrection('change location'), { kind: 'field', field: 'location', value: null });
  assert.deepEqual(parseCorrection('Actually the time was around five'),
    { kind: 'field', field: 'time', value: 'around five' });
  assert.deepEqual(parseCorrection('change it'), { kind: 'ambiguous', value: null });
  assert.equal(parseCorrection('near the canteen'), null);
  // A judgement is not a new value.
  assert.deepEqual(parseCorrection('no, the time is wrong'), { kind: 'field', field: 'time', value: null });
  assert.deepEqual(parseCorrection('the location is not right'), { kind: 'field', field: 'location', value: null });
  assert.equal(parseCorrection('that is it'), null);
});

test('"the time is wrong" asks for the new time instead of storing "wrong"', () => {
  const before = run(FILLED).state;
  const { state, last } = run(['no, the time is wrong'], before);
  assert.equal(state.phase, 'new_value');
  assert.equal(state.pendingField, 'time');
  assert.equal(state.draft.time, before.draft.time);
  assert.equal(last.say, PROMPTS.askNewValue('time', before.draft.time));
});

// ---------- regressions from the first real microphone run (2026-12-16) ----------

const HEARD_TIME = "tomorrow's Early this morning around 10:00";
const HEARD_ITEM_FIX = 'Change the item to umbrella not a umbrella and yeah after that comfortable';
const THREE = ['a black backpack', 'red star keychain on the zip', 'near the library, I think'];

test('mic run: conflicting day references in the time answer are not accepted', () => {
  const asked = run(THREE).state;
  const { state, last } = run([HEARD_TIME], asked);
  assert.equal(last.event, 'clarify_time');
  assert.equal(last.say, PROMPTS.timeDayConflict(HEARD_TIME, ['today', 'tomorrow']));
  assert.equal(state.phase, 'capture', 'no readback yet');
  assert.equal(state.pendingField, 'time');
  assert.equal(state.draft.time, null);
  assert.equal(confirmedReportDraft(run(['yes, confirm'], state).state), null, 'cannot confirm past it');
});

test('mic run: the clarified time is stored and only it reaches the report', () => {
  const { state } = run([...THREE, HEARD_TIME, 'around ten this morning', 'confirm']);
  assert.equal(state.draft.time, 'around ten this morning');
  const report = formatReport(confirmedReportDraft(state), { preparedAt: state.confirmedAt });
  assert.match(report, /Approximate time: +around ten this morning/);
  assert.doesNotMatch(report, /tomorrow/i);
});

test('a bare day as the clarification is kept as said, not merged or guessed', () => {
  const { state } = run([...THREE, HEARD_TIME, 'today']);
  assert.equal(state.draft.time, 'today');
  const again = run([...THREE, HEARD_TIME, 'yesterday, today']);
  assert.equal(again.last.event, 'clarify_time', 'a still-conflicting reply is asked about again');
});

test('valid approximate times are accepted in one turn', () => {
  for (const time of ['around ten this morning', 'yesterday afternoon', 'around four yesterday',
    'last night or early this morning', 'the day before yesterday around noon', 'Monday evening, I think',
    'not sure, maybe today', 'around 10:00']) {
    const { state, last } = run([...THREE, time]);
    assert.equal(last.event, 'captured', time);
    assert.equal(state.draft.time, time);
    assert.equal(state.phase, 'review', time);
  }
});

test('mic run: conflicting time in a correction keeps the old time and asks again', () => {
  const before = run(FILLED).state;
  const { state, last } = run([`change the time to ${HEARD_TIME}`], before);
  assert.equal(last.event, 'clarify');
  assert.equal(state.phase, 'new_value');
  assert.equal(state.pendingField, 'time');
  assert.deepEqual(state.draft, before.draft);
});

test('mic run: inline item correction with conflicting wording keeps the item and asks for just the replacement', () => {
  const before = run(FILLED).state;
  const asked = run([HEARD_ITEM_FIX], before);
  assert.equal(asked.last.event, 'clarify');
  assert.equal(asked.last.say, PROMPTS.replacementUnclear('item',
    'umbrella not a umbrella and yeah after that comfortable', 'black backpack'));
  assert.equal(asked.state.phase, 'new_value');
  assert.equal(asked.state.pendingField, 'item');
  assert.deepEqual(asked.state.draft, before.draft, 'every field unchanged');

  const { state } = run(['umbrella'], asked.state);
  assert.equal(state.phase, 'review');
  assert.equal(state.draft.item, 'umbrella');
  for (const f of ['detail', 'location', 'time']) assert.equal(state.draft[f], before.draft[f]);
});

test('mic run: the same conflicting correction after confirmation hides the report and keeps the item', () => {
  const confirmed = run([...FILLED, 'confirm']).state;
  const { state } = run([HEARD_ITEM_FIX], confirmed);
  assert.equal(confirmedReportDraft(state), null);
  assert.equal(state.draft.item, 'black backpack');
  assert.equal(run(['umbrella', 'yes'], state).state.confirmedDraft.item, 'umbrella');
});

test('clean inline correction still works in one turn and preserves other fields', () => {
  const before = run(FILLED).state;
  const { state, last } = run(['change the item to umbrella'], before);
  assert.equal(last.event, 'corrected');
  assert.equal(state.phase, 'review');
  assert.equal(state.draft.item, 'umbrella');
  for (const f of ['detail', 'location', 'time']) assert.equal(state.draft[f], before.draft[f]);
});

test('conflicting correction while still answering questions changes nothing', () => {
  const asked = run(['a black backpack']).state; // now asking for the detail
  const { state, last } = run([HEARD_ITEM_FIX], asked);
  assert.equal(last.event, 'clarify');
  assert.equal(state.draft.item, 'black backpack');
  assert.equal(state.pendingField, 'detail');
});

// ---------- regression from real microphone run: two fields in one correction ----------

const HEARD_TWO_FIELDS = 'change the item to a water bottle and last seen to nearby classroom';
const TWO_FIELDS_PROMPT = 'I heard changes to the item and where you last saw it. Which would you like to change first?';

test('mic run: two field instructions in one correction are detected before anything is applied', () => {
  assert.deepEqual(parseCorrection(HEARD_TWO_FIELDS), { kind: 'multiple', fields: ['item', 'location'] });
  const before = run(FILLED).state;
  const { state, last } = run([HEARD_TWO_FIELDS], before);
  assert.equal(last.say, TWO_FIELDS_PROMPT);
  assert.equal(state.phase, 'choose_field');
  assert.deepEqual(state.draft, before.draft, 'every field unchanged');
  assert.equal(confirmedReportDraft(state), null);
});

test('two-field correction: answering "item" asks for the item, then reads the revised draft back', () => {
  const before = run(FILLED).state;
  const { state, steps } = run([HEARD_TWO_FIELDS, 'item', 'a water bottle'], before);
  assert.equal(steps[1].say, PROMPTS.askNewValue('item', 'black backpack'));
  assert.equal(state.phase, 'review');
  assert.equal(state.draft.item, 'water bottle');
  for (const f of ['detail', 'location', 'time']) assert.equal(state.draft[f], before.draft[f]);
  assert.ok(steps[2].say.includes(PROMPTS.readback(state.draft)), 'revised draft read back');
});

test('two-field correction: answering "last seen" asks for the location; both changes can then be made', () => {
  const before = run(FILLED).state;
  const { state, steps } = run([HEARD_TWO_FIELDS, 'last seen', 'nearby classroom',
    'change the item to a water bottle', 'confirm'], before);
  assert.equal(steps[1].say, PROMPTS.askNewValue('location', before.draft.location));
  assert.equal(steps[2].state.draft.location, 'nearby classroom');
  assert.equal(steps[2].state.draft.item, before.draft.item, 'item untouched by the location answer');
  assert.ok(steps[3].say.includes(PROMPTS.readback(steps[3].state.draft)), 'readback before confirmation');
  const report = formatReport(confirmedReportDraft(state), { preparedAt: state.confirmedAt });
  assert.match(report, /Item: +water bottle\n/);
  assert.match(report, /Last seen: +nearby classroom\n/);
  assert.match(report, /Identifying detail: +red star keychain on the zip/);
});

test('two-field correction: a complete single-field correction as the reply applies directly', () => {
  const before = run(FILLED).state;
  const { state, last } = run([HEARD_TWO_FIELDS, 'change the last seen to nearby classroom'], before);
  assert.equal(last.event, 'corrected');
  assert.equal(state.draft.location, 'nearby classroom');
  assert.equal(state.draft.item, before.draft.item);
});

test('two-field correction after confirmation hides the report and changes nothing', () => {
  const confirmed = run([...FILLED, 'confirm']).state;
  const { state, last } = run([HEARD_TWO_FIELDS], confirmed);
  assert.equal(last.say, TWO_FIELDS_PROMPT);
  assert.equal(confirmedReportDraft(state), null);
  assert.deepEqual(state.draft, confirmed.draft);
});

test('"and" inside a single value is not a second instruction', () => {
  const before = run(FILLED).state;
  const { state, last } = run(['change the item to a black and white umbrella'], before);
  assert.equal(last.event, 'corrected');
  assert.equal(state.draft.item, 'black and white umbrella');
  for (const f of ['detail', 'location', 'time']) assert.equal(state.draft[f], before.draft[f]);
  assert.deepEqual(parseCorrection('change the location to between the canteen and the main gate'),
    { kind: 'field', field: 'location', value: 'between the canteen and the main gate' });
  assert.deepEqual(parseCorrection('change the item to a bag and the time to five'),
    { kind: 'multiple', fields: ['item', 'time'] });
});

test('two-field correction while still answering questions changes nothing', () => {
  const asked = run(['a black backpack', 'red keychain']).state; // now asking for the location
  const { state, last } = run([HEARD_TWO_FIELDS], asked);
  assert.equal(last.event, 'clarify');
  assert.equal(state.draft.item, 'black backpack');
  assert.equal(state.draft.location, null);
  assert.equal(state.pendingField, 'location');
});

// ---------- regression from the second-person trial: vague field name while choosing a field ----------

const HEARD_VAGUE_FIELD = 'change the last thing to library';

test('trial: "change the last thing to library" after the which-field question changes no field', () => {
  const before = run(FILLED).state;
  const asking = run([HEARD_TWO_FIELDS], before).state; // app asked which field to change first
  assert.equal(asking.phase, 'choose_field');
  const { state, last } = run([HEARD_VAGUE_FIELD], asking);
  assert.deepEqual(state.draft, before.draft, 'no field changes');
  assert.equal(state.phase, 'choose_field');
  assert.equal(last.say, PROMPTS.askWhichField);
  assert.notEqual(state.draft.item, 'library');
});

test('trial: recovery with an explicit location command after the vague one', () => {
  const before = run(FILLED).state;
  const { state, last } = run([HEARD_TWO_FIELDS, HEARD_VAGUE_FIELD, 'change the location to library'], before);
  assert.equal(last.event, 'corrected');
  assert.equal(state.phase, 'review');
  assert.equal(state.draft.location, 'library');
  for (const f of ['item', 'detail', 'time']) assert.equal(state.draft[f], before.draft[f]);
  assert.ok(last.say.includes(PROMPTS.readback(state.draft)), 'revised draft read back');
});

test('trial: the bare reply "location" still works after the vague command', () => {
  const before = run(FILLED).state;
  const { state } = run([HEARD_TWO_FIELDS, HEARD_VAGUE_FIELD, 'location'], before);
  assert.equal(state.draft.location, 'library', 'held value goes to the field the student named');
  assert.equal(state.draft.item, before.draft.item);
});

test('the same vague command during review also changes nothing', () => {
  const before = run(FILLED).state;
  const { state, last } = run([HEARD_VAGUE_FIELD], before);
  assert.deepEqual(state.draft, before.draft);
  assert.equal(last.say, PROMPTS.askWhichField);
});

test('field names must be exact apart from filler words', () => {
  for (const [phrase, field] of [['location', 'location'], ['the location please', 'location'],
    ['last seen', 'location'], ['item first', 'item'], ['the time', 'time'], ['When', 'time']]) {
    assert.equal(fieldNamedExactly(phrase), field, phrase);
  }
  for (const phrase of ['the last thing', 'last thing', 'the first one', 'colour', 'it']) {
    assert.equal(fieldNamedExactly(phrase), null, phrase);
  }
  const before = run(FILLED).state;
  const vagueReply = run([HEARD_TWO_FIELDS, 'last thing'], before);
  assert.equal(vagueReply.last.say, PROMPTS.askWhichField);
  assert.deepEqual(vagueReply.state.draft, before.draft);
});
