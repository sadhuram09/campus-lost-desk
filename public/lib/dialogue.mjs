// Deterministic dialogue for Campus Lost Desk. Pure functions only: no DOM, no speech, no clock
// unless one is passed in. The same functions handle spoken and typed input.
//
// Phases:
//   idle          before Start
//   capture       asking for item, detail, location, time in order (pendingField = field asked)
//   review        draft is complete; waiting for "confirm" or a correction
//   choose_field  a change was requested but the field is unclear (pendingValue may hold the new text)
//   new_value     field is known; waiting for its new text (pendingField)
//   confirmed     confirmedDraft holds the snapshot the report is built from

import { FIELD_ORDER, FIELDS, PROMPTS } from '../prompts/dialogue.mjs';

export function createState() {
  return {
    phase: 'idle',
    draft: { item: null, detail: null, location: null, time: null },
    pendingField: null,
    pendingValue: null,
    confirmedDraft: null,
    confirmedAt: null,
    needsReconfirm: false, // true after an edit to a confirmed report, until confirmed again
  };
}

export function start(state = createState()) {
  const next = { ...createState(), phase: 'capture', pendingField: 'item' };
  return { state: next, say: `${PROMPTS.greeting} ${PROMPTS.ask.item}`, event: 'started' };
}

// The report is only available while confirmed. Any edit clears it.
export function confirmedReportDraft(state) {
  return state.phase === 'confirmed' ? state.confirmedDraft : null;
}

export function missingFields(draft) {
  return FIELD_ORDER.filter((f) => !draft[f]);
}

// ---------- text helpers ----------

function tidy(text) {
  return String(text ?? '').replace(/\s+/g, ' ').trim().replace(/^[,.;:!?\s]+|[,.;:!?\s]+$/g, '');
}

// Removes runs of 6+ digits (phone, ID, card numbers). Short numbers like "4" or "6:30" stay.
const LONG_NUMBER = /\d(?:[\s-]?\d){5,}/g;
export function redactNumbers(text) {
  const redacted = text.replace(LONG_NUMBER, '[number removed]');
  return { text: redacted, removed: redacted !== text };
}

function cleanItem(text) {
  return text
    .replace(/^(?:um+|uh+)\b[\s,]*/i, '')
    .replace(/^i\s+(?:think\s+)?(?:have\s+|'ve\s+)?(?:lost|left|dropped|misplaced)\s+/i, '')
    .replace(/^(?:my|a|an|the)\s+/i, '');
}

const CONFIRM_VOCAB = new Set(['yes', 'yeah', 'yep', 'yup', 'ok', 'okay', 'sure', 'confirm', 'confirmed',
  'correct', 'right', "that's", 'thats', 'that', "it's", 'its', 'it', 'is', 'looks', 'good', 'all', 'perfect',
  'done', 'please', 'fine', 'great', 'exactly']);
const CONFIRM_STRONG = new Set(['yes', 'yeah', 'yep', 'yup', 'confirm', 'confirmed', 'correct', 'right',
  'good', 'perfect', 'done', 'fine', 'exactly']);

// True only if the whole utterance is a confirmation ("yes, confirm", "that's right").
// Anything with other content ("the right wing", "yes but change the time") is not.
export function isConfirmation(text) {
  const words = tidy(text).toLowerCase().replace(/[^a-z' ]+/g, ' ').split(/\s+/).filter(Boolean);
  if (!words.length) return false;
  return words.every((w) => CONFIRM_VOCAB.has(w)) && words.some((w) => CONFIRM_STRONG.has(w));
}

function isPlainNo(text) {
  return /^(no|nope|nah|wrong|that's wrong|thats wrong|not right|that's not right|incorrect|no that's wrong)$/i
    .test(tidy(text).replace(/,/g, ''));
}

function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

// Strict: the phrase must BE a field name, apart from filler such as "the", "my", "please",
// "first". "last seen" -> location, "the time please" -> time, but "the last thing" -> null.
// Used wherever the answer decides which field gets overwritten.
const TARGET_FILLER_START = /^(?:(?:um|uh|ok|okay|so|well|let's|lets|change|fix|do|the|my)\s+)+/;
const TARGET_FILLER_END = /(?:\s+(?:please|first|one|field|part|then|instead))+$/;
const SYNONYM_TO_FIELD = new Map(FIELD_ORDER.flatMap((f) => FIELDS[f].synonyms.map((s) => [s, f])));

function normalizeTarget(phrase) {
  return tidy(phrase).toLowerCase().replace(/[^a-z' ]+/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(TARGET_FILLER_START, '').replace(TARGET_FILLER_END, '');
}

export function fieldNamedExactly(phrase) {
  return SYNONYM_TO_FIELD.get(normalizeTarget(phrase)) ?? null;
}

// "the location and time" -> ['location', 'time']; null unless every part is a field name.
export function fieldsListedExactly(phrase) {
  const parts = normalizeTarget(phrase).split(/\s*(?:,|\band\b|\bor\b|&)\s*/).filter(Boolean);
  if (parts.length < 2) return null;
  const fields = parts.map(fieldNamedExactly);
  return fields.every(Boolean) ? [...new Set(fields)] : null;
}

// Loose: which field words appear anywhere in a phrase? Only used to spot a possible second
// instruction, where the worst outcome is an extra question, never a changed field.
export function fieldsNamedIn(phrase) {
  const lower = ` ${phrase.toLowerCase()} `;
  return FIELD_ORDER.filter((f) => FIELDS[f].synonyms.some((s) => new RegExp(`\\b${escapeRe(s)}\\b`).test(lower)));
}

const LEAD_IN = /^(?:(?:no|nope|actually|sorry|wait|oh|um|uh|okay|ok|yes|yeah|and|but|so)\b[\s,]*)+/i;
const CHANGE_VERB = /^(?:(?:can|could)\s+you\s+|please\s+)?(?:change|update|set|fix|edit|correct|replace|switch)\s+(.+?)(?:\s+(?:to|as|into)\s+(.+))?$/i;
const IS_FORM = /^((?:the\s+|my\s+)?[a-z']+(?:\s+[a-z']+)?)\s+(?:should\s+be|should\s+say|is\s+actually|was\s+actually|is|was)\s+(.+)$/i;
const PRONOUNS = /^(?:it|that|this|it's|its)$/i;
// "the time is wrong" names a field but gives no new value.
const NOT_A_VALUE = /^(?:wrong|incorrect|not right|not correct|off|a mistake|mistaken|it|that)$/i;
const valueOrNull = (text) => {
  const value = tidy(text);
  return value && !NOT_A_VALUE.test(value) ? value : null;
};

// Parses a correction request.
//   { kind: 'field', field, value|null }   "change the location to X" / "change location"
//   { kind: 'multiple' }                    "change the location and time"
//   { kind: 'ambiguous', value|null }       "change the colour to black" / "it was the canteen"
//   null                                    not a correction
export function parseCorrection(text) {
  const body = tidy(text).replace(LEAD_IN, '');

  const verb = body.match(CHANGE_VERB);
  if (verb) {
    const value = verb[2] ? valueOrNull(verb[2]) : null;
    const field = fieldNamedExactly(verb[1]);
    if (field) return singleOrMultiple(field, value);
    if (fieldsListedExactly(verb[1])) return { kind: 'multiple' };
    // Anything else ("the last thing", "the colour", "it") doesn't name one field: ask.
    return { kind: 'ambiguous', value };
  }

  const is = body.match(IS_FORM);
  if (is) {
    const target = is[1].replace(/^(?:the|my)\s+/i, '');
    const field = fieldNamedExactly(target);
    const value = valueOrNull(is[2]);
    if (field) return singleOrMultiple(field, value);
    if (PRONOUNS.test(target) && value) return { kind: 'ambiguous', value };
  }
  return null;
}

// A second field instruction hidden inside the new value: "a water bottle AND LAST SEEN TO ...".
// Needs a joining word, a field name of one or two words, then "to/as/is/was/should be",
// so "a black and white umbrella" is not caught.
const SECOND_INSTRUCTION = /\b(?:and|also|then|plus)\s+(?:(?:change|update|set|make)\s+)?(?:the\s+|my\s+)?([a-z']+(?:\s+[a-z']+)?)\s+(?:to|as|is|was|should\s+be)\b/gi;

export function secondFieldIn(value) {
  for (const match of value.matchAll(SECOND_INSTRUCTION)) {
    const fields = fieldsNamedIn(match[1]);
    if (fields.length) return fields[0];
  }
  return null;
}

function singleOrMultiple(field, value) {
  const second = value ? secondFieldIn(value) : null;
  if (!second) return { kind: 'field', field, value };
  // "change the item to X and item to Y": one field, but which value? Ask for it.
  if (second === field) return { kind: 'field', field, value: null };
  return { kind: 'multiple', fields: [field, second] };
}

// ---------- answers that need a follow-up question ----------

// Day references in a time answer. Checked in this order; each match is removed before the
// next check, so "day before yesterday" isn't also counted as "yesterday".
const DAY_GROUPS = [
  ['the day before yesterday', /\bday before yesterday\b/gi],
  ['yesterday', /\b(?:yesterday|last night)\b/gi],
  ['today', /\b(?:today|tonight|this (?:morning|afternoon|evening))\b/gi],
  ['tomorrow', /\btomorrow\b/gi],
];
// "last night or this morning" is honest uncertainty, not a transcription conflict.
const STATED_UNCERTAINTY = /\b(?:or|either|not sure)\b/i;

// Returns the clashing days in a time answer ("tomorrow's early this morning" -> ['today',
// 'tomorrow']), or [] when the answer is usable as it is. Never picks a day itself.
export function conflictingDays(text) {
  if (STATED_UNCERTAINTY.test(text)) return [];
  let rest = text;
  const days = [];
  for (const [name, pattern] of DAY_GROUPS) {
    if (rest.match(pattern)) {
      days.push(name);
      rest = rest.replace(pattern, ' ');
    }
  }
  return days.length > 1 ? days : [];
}

// Self-repairs and trailing commands inside an inline correction, e.g.
// "umbrella not a umbrella and yeah after that comfortable". The value can't be trusted as is.
const CONFLICTING_WORDING = /\b(?:not\s+(?:a|an|the|my)|i\s+mean|no\s+wait|or\s+rather|scratch\s+that|sorry|actually|and\s+yeah|after\s+that|and\s+then|confirm(?:ed)?)\b/i;
export function hasConflictingWording(value) {
  return CONFLICTING_WORDING.test(value);
}

// ---------- transitions ----------

function reply(state, say, event) { return { state, say, event }; }

function reviewPrompt(draft) { return `${PROMPTS.readback(draft)} ${PROMPTS.reviewQuestion}`; }

// Leaving 'confirmed' for any edit throws away the old report.
function invalidateIfConfirmed(state) {
  if (state.phase !== 'confirmed') return state;
  return { ...state, confirmedDraft: null, confirmedAt: null, needsReconfirm: true };
}

// Keep the current value and wait for a clean answer for this one field.
function askAgainFor(state, field, say) {
  const next = { ...state, phase: 'new_value', pendingField: field, pendingValue: null };
  return reply(next, say, 'clarify');
}

// Writes a new value into one field and reads the draft back. `inline` means the value came
// inside a command ("change the item to ..."), so self-repairs in it are not trusted.
function applyValue(state, field, rawValue, { inline = false } = {}) {
  const cleaned = field === 'item' ? cleanItem(tidy(rawValue)) : tidy(rawValue);
  if (!cleaned) return null;
  const label = FIELDS[field].label;
  if (inline && hasConflictingWording(cleaned)) {
    return askAgainFor(state, field, PROMPTS.replacementUnclear(label, cleaned, state.draft[field]));
  }
  const days = field === 'time' ? conflictingDays(cleaned) : [];
  if (days.length) return askAgainFor(state, field, PROMPTS.timeDayConflict(cleaned, days));

  const { text, removed } = redactNumbers(cleaned);
  const draft = { ...state.draft, [field]: text };
  const next = { ...state, draft, phase: 'review', pendingField: null, pendingValue: null };
  const parts = [removed ? PROMPTS.numberRemoved : '', PROMPTS.corrected(label),
    state.needsReconfirm ? PROMPTS.editedAfterConfirm : '', reviewPrompt(draft)];
  return reply(next, parts.filter(Boolean).join(' '), 'corrected');
}

// Nothing in the draft changes here. `fields` (when known) names the parts the student mentioned.
function askWhich(state, kind, value = null, fields = null) {
  const next = { ...invalidateIfConfirmed(state), phase: 'choose_field', pendingField: null, pendingValue: value };
  let say = kind === 'multiple' ? PROMPTS.askWhichFieldOneAtATime : PROMPTS.askWhichField;
  if (fields) say = PROMPTS.multipleChanges(fields.map((f) => FIELDS[f].heardAs));
  return reply(next, say, 'ambiguous');
}

function askNewValue(state, field) {
  const next = { ...invalidateIfConfirmed(state), phase: 'new_value', pendingField: field, pendingValue: null };
  return reply(next, PROMPTS.askNewValue(FIELDS[field].label, next.draft[field]), 'ask_new_value');
}

function applyCorrection(state, correction) {
  if (correction.kind === 'multiple') return askWhich(state, 'multiple', null, correction.fields ?? null);
  if (correction.kind === 'ambiguous') return askWhich(state, 'ambiguous', correction.value);
  if (!correction.value) return askNewValue(state, correction.field);
  return applyValue(invalidateIfConfirmed(state), correction.field, correction.value, { inline: true })
    ?? askNewValue(state, correction.field);
}

function handleCapture(state, text) {
  const field = state.pendingField;

  if (isConfirmation(text)) {
    return reply(state, `${PROMPTS.tooEarlyToConfirm(FIELDS[field].label)} ${PROMPTS.ask[field]}`, 'early_confirm');
  }

  // A correction to a field that is already filled ("change the item to ...") while still capturing.
  const correction = parseCorrection(text);
  // Two changes in one breath while still capturing: change nothing, keep asking the current question.
  if (correction?.kind === 'multiple') {
    return reply(state, `${PROMPTS.notChangedMultiple} ${PROMPTS.ask[field]}`, 'clarify');
  }
  if (correction?.kind === 'field' && correction.value && state.draft[correction.field]) {
    if (hasConflictingWording(correction.value)) {
      return reply(state, `${PROMPTS.notChangedDuringCapture(FIELDS[correction.field].label)} ${PROMPTS.ask[field]}`, 'clarify');
    }
    const draft = { ...state.draft, [correction.field]: redactNumbers(tidy(correction.value)).text };
    return reply({ ...state, draft }, `${PROMPTS.corrected(FIELDS[correction.field].label)} ${PROMPTS.ask[field]}`, 'corrected');
  }

  // "the time was around four" while being asked for the time: keep just "around four".
  let value = correction?.kind === 'field' && correction.field === field && correction.value
    ? correction.value
    : tidy(text);
  if (!value) return reply(state, `${PROMPTS.emptyAnswer} ${PROMPTS.ask[field]}`, 'empty');

  // A time that names clashing days isn't stored. Ask once, and the next answer is checked again.
  const days = field === 'time' ? conflictingDays(value) : [];
  if (days.length) return reply(state, PROMPTS.timeDayConflict(value, days), 'clarify_time');

  const draft = { ...state.draft };
  const notes = [];

  if (field === 'item') {
    value = cleanItem(value);
    if (/^(?:i\s+)?(?:don'?t know|not sure|no idea)$/i.test(value) || !value) {
      return reply(state, PROMPTS.itemUnknown, 'item_unknown');
    }
    // "a black backpack with a red keychain" -> item + detail in one answer.
    const split = value.match(/^(.+?)\s+with\s+(.+)$/i);
    if (split && !draft.detail) {
      value = split[1];
      draft.detail = redactNumbers(tidy(split[2])).text;
      notes.push(PROMPTS.detailCapturedFromItem(draft.detail));
    }
  }

  const { text: safe, removed } = redactNumbers(value);
  if (removed) notes.unshift(PROMPTS.numberRemoved);
  draft[field] = safe;

  const remaining = missingFields(draft);
  if (remaining.length) {
    const nextField = remaining[0];
    return reply({ ...state, draft, pendingField: nextField },
      [...notes, PROMPTS.ask[nextField]].join(' '), 'captured');
  }
  return reply({ ...state, draft, phase: 'review', pendingField: null },
    [...notes, reviewPrompt(draft)].join(' '), 'captured');
}

function handleReview(state, text, now) {
  if (isConfirmation(text)) {
    if (state.phase === 'confirmed') return reply(state, PROMPTS.alreadyConfirmed, 'already_confirmed');
    const next = { ...state, phase: 'confirmed', confirmedDraft: { ...state.draft }, confirmedAt: now,
      needsReconfirm: false, pendingField: null, pendingValue: null };
    return reply(next, PROMPTS.confirmed, 'confirmed');
  }
  const correction = parseCorrection(text);
  if (correction) return applyCorrection(state, correction);
  if (isPlainNo(text)) return askWhich(state, 'ambiguous');
  if (state.phase === 'confirmed') return reply(state, PROMPTS.alreadyConfirmed, 'help');
  return reply(state, PROMPTS.reviewHelp, 'help');
}

function handleChooseField(state, text, now) {
  // A full instruction ("change the time to five") or "confirm" still works here.
  if (isConfirmation(text) || parseCorrection(text)) {
    return handleReview({ ...state, phase: 'review' }, text, now);
  }
  // A bare reply must name exactly one field ("location", "the item please", "last seen").
  if (fieldsListedExactly(text)) return reply(state, PROMPTS.askWhichFieldOneAtATime, 'ambiguous');
  const field = fieldNamedExactly(text);
  if (!field) return reply(state, PROMPTS.askWhichField, 'ambiguous');
  if (state.pendingValue) {
    return applyValue(state, field, state.pendingValue, { inline: true }) ?? askNewValue(state, field);
  }
  return askNewValue(state, field);
}

function handleNewValue(state, text) {
  const field = state.pendingField;
  if (!tidy(text) || isConfirmation(text)) {
    return reply(state, PROMPTS.askNewValue(FIELDS[field].label, state.draft[field]), 'ask_new_value');
  }
  return applyValue(state, field, text) ?? reply(state, PROMPTS.askNewValue(FIELDS[field].label, state.draft[field]), 'ask_new_value');
}

// Main entry point for every student turn, spoken or typed.
export function handle(state, text, { now = new Date() } = {}) {
  switch (state.phase) {
    case 'idle': {
      const started = start(state);
      const result = handleCapture(started.state, text);
      return { ...result, say: `${PROMPTS.greeting} ${result.say}` };
    }
    case 'capture': return handleCapture(state, text);
    case 'review':
    case 'confirmed': return handleReview(state, text, now);
    case 'choose_field': return handleChooseField(state, text, now);
    case 'new_value': return handleNewValue(state, text);
    default: return reply(state, PROMPTS.reviewHelp, 'help');
  }
}
