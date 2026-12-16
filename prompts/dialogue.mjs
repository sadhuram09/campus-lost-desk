// Every sentence the app says or shows during the conversation.
// Imported at runtime by public/lib/dialogue.mjs, so editing this file changes what users hear.

export const FIELD_ORDER = ['item', 'detail', 'location', 'time'];

// How each field is named when the app speaks about it, and words a student might use for it.
export const FIELDS = {
  // heardAs: how the app names the field when repeating back a request ("changes to the item and ...").
  item: { label: 'item', heardAs: 'the item', synonyms: ['item', 'thing', 'object', 'what i lost'] },
  detail: { label: 'identifying detail', heardAs: 'the identifying detail', synonyms: ['detail', 'details', 'description', 'feature', 'mark', 'marking', 'identifying detail'] },
  location: { label: 'location', heardAs: 'where you last saw it', synonyms: ['location', 'place', 'where', 'spot', 'last seen'] },
  time: { label: 'time', heardAs: 'the time', synonyms: ['time', 'when', 'day', 'date'] },
};

// Words that could belong to more than one field. Hearing only these means "ask which field".
export const AMBIGUOUS_WORDS = ['colour', 'color', 'brand', 'it', 'that', 'answer'];

export const PROMPTS = {
  greeting:
    "Hi, I'll help you write a lost-item report you can show or copy to your campus lost and found. " +
    "I won't ask for your name, phone number, or student ID.",

  // Capture: one question per missing field.
  ask: {
    item: 'What did you lose?',
    detail: 'What would help someone recognise it? For example a colour, brand, sticker, or something inside it.',
    location: 'Where did you last have it? A rough place is fine, like "near the library".',
    time: 'Roughly when was that? Something like "around four yesterday" is fine.',
  },
  // Said when the item answer already contained a detail ("a black bag with a red keychain").
  detailCapturedFromItem: (detail) => `Got it, I noted "${detail}" as the identifying detail.`,
  itemUnknown: "I need at least a rough idea of the item, like 'a bag' or 'my phone'. What did you lose?",
  emptyAnswer: "I didn't catch an answer. Could you say that again, or type it below?",
  tooEarlyToConfirm: (missingLabel) => `There's nothing to confirm yet. I still need the ${missingLabel}.`,
  numberRemoved:
    "I removed a long number from that answer. This report doesn't need ID, phone, or card numbers.",

  // Review.
  readback: (d) =>
    `Here's your report. Item: ${d.item}. Identifying detail: ${d.detail}. ` +
    `Last seen: ${d.location}. Approximate time: ${d.time}.`,
  reviewQuestion:
    'Is that right? Say "confirm" to finish, or tell me what to change, for example "change the location to the canteen".',
  reviewHelp:
    'Sorry, I need either "confirm", or a change like "change the time to around five". What would you like to do?',

  // Correction.
  askWhichField: 'Which part should I change: the item, the identifying detail, the location, or the time?',
  askWhichFieldOneAtATime: "Let's change one part at a time. Which first: the item, the identifying detail, the location, or the time?",
  // Two field instructions in one sentence ("change the item to X and last seen to Y").
  multipleChanges: (names) => `I heard changes to ${names.join(' and ')}. Which would you like to change first?`,
  notChangedMultiple:
    "I didn't change anything because I heard changes to more than one part. You can fix them one at a time when I read the report back.",
  askNewValue: (label, current) => `What should the ${label} say instead? Right now it says "${current}".`,
  corrected: (label) => `Okay, I changed the ${label}.`,
  // An inline correction with self-repairs or extra words ("umbrella not a umbrella and yeah ...").
  replacementUnclear: (label, heard, current) =>
    `I heard "${heard}", which sounds like more than one answer, so I kept the ${label} as "${current}". ` +
    `What should the ${label} be? Please say just the new ${label}.`,
  notChangedDuringCapture: (label) =>
    `I didn't change the ${label} because I heard more than one answer. You can fix it when I read the report back.`,
  // A time answer naming clashing days ("tomorrow's early this morning"). The app never picks one.
  timeDayConflict: (heard, days) =>
    `I heard "${heard}", which mentions ${days.join(' and ')}. Which day was it, and roughly when? ` +
    'For example, "around ten this morning".',

  // Confirmation.
  confirmed:
    'Confirmed. Your report is ready below. You can copy it or download it, then send it through your campus lost-and-found channel yourself. ' +
    "I haven't sent it anywhere.",
  editedAfterConfirm: 'That change means the earlier report is out of date. Please confirm again.',
  alreadyConfirmed:
    'Your report is ready below. To change something, say for example "change the location to the canteen". To start over, press Reset.',

  // Recovery after speech problems. The draft is kept in every case.
  recovery: {
    'no-speech': "I didn't hear anything. Press Speak and try again, or type your answer below.",
    aborted: 'Listening stopped. Press Speak to try again, or type your answer below.',
    'audio-capture': "I couldn't use a microphone. Check it's plugged in and not used by another app, or type your answer below.",
    'not-allowed': "Microphone access is blocked. You can type your answers below, or allow the microphone from the icon in Chrome's address bar.",
    'service-not-allowed': "Chrome's speech service isn't available here. Please type your answers below.",
    network: "Chrome's speech service couldn't be reached. Check your connection and press Speak again, or type your answer below.",
    'language-not-supported': "This browser can't recognise Indian English. Please type your answers below.",
    unsupported: "This browser doesn't support speech recognition. Use Chrome or Edge on a computer, or type your answers below.",
    default: 'Something went wrong with listening. Press Speak to try again, or type your answer below.',
  },
};
