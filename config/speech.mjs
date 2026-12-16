// Non-secret speech settings imported at runtime by the app and the mic check.
// Changing a value here changes what the browser does; nothing else reads env vars or keys.

export const SPEECH = Object.freeze({
  // BCP-47 language for both recognition and the preferred synthesis voice.
  lang: 'en-IN',

  recognition: Object.freeze({
    // Click-to-speak: one utterance per click, recognition stops on its own after a pause.
    continuous: false,
    // Only final results drive the dialogue. Interim text is shown as a live hint.
    interimResults: true,
    maxAlternatives: 1,
    // false = let Chrome choose (on-device if a language pack is installed, otherwise
    // Google's cloud speech service). true = require on-device and fail if unavailable.
    processLocally: false,
    // Give up waiting for a final result after this long (ms) and treat it as silence.
    watchdogMs: 12000,
  }),

  synthesis: Object.freeze({
    rate: 1.0,
    pitch: 1.0,
    // Voices tried in order. First match on lang wins; falls back to the browser default.
    preferredLangs: ['en-IN', 'en-GB', 'en-US'],
    // Chrome loads voices asynchronously. Wait at most this long before using the default.
    voiceLoadTimeoutMs: 1500,
  }),
});
