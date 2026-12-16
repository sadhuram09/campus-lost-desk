// Scores a transcript against the meaning-critical words of a test utterance.
// Pure function, used by the mic check page and by the unit tests.

export function normalize(text) {
  return ` ${String(text).toLowerCase()
    .replace(/[-–—]/g, ' ')        // second-floor -> second floor
    .replace(/[^a-z0-9:. ]+/g, ' ') // drop punctuation except time separators
    .replace(/\.(?=\s|$)/g, ' ')    // drop sentence-final dots, keep 6.30 and p.m
    .replace(/\s+/g, ' ')
    .trim()} `;
}

export function scoreTranscript(transcript, mustHear) {
  const heard = normalize(transcript);
  const missing = [];
  for (const options of mustHear) {
    // normalize() pads with spaces, so this is a whole-word (or whole-phrase) match.
    const found = options.some((option) => heard.includes(normalize(option)));
    if (!found) missing.push(options[0]);
  }
  return { pass: missing.length === 0, missing };
}
