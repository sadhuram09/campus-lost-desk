# Campus Lost Desk

A voice-first helper for a student who has just lost something on campus. It asks four short
questions, reads the answers back, lets the student fix any part by voice, and produces a plain-text
report they can show or copy into their campus lost-and-found channel.

**It does not send the report anywhere.** It is not connected to any campus system, and it can't
tell anyone whether an item was found.

- Static HTML/CSS/JavaScript. No build step, no dependencies, no keys.
- Speech: Chrome's built-in Web Speech API (`en-IN` recognition and speech synthesis).
- Dialogue: deterministic. A small state machine with fixed prompts, no LLM.
- Session data lives only in page memory. Reset or closing the tab clears it.

## 60-second quickstart (WSL + Windows Chrome)

```bash
cd campus-lost-desk
python3 -m http.server 8000 --directory public     # or: npm run serve
```

In **Chrome on Windows**, open **http://localhost:8000**. WSL2's default networking forwards
`localhost` to the WSL server, and `localhost` counts as a secure context, so Chrome allows the
microphone without HTTPS. If `localhost` doesn't connect, try http://127.0.0.1:8000.

1. Click **Start**. The app speaks the first question.
2. Click **Speak**, answer, and pause. Recognition stops on its own, then the app replies.
3. After four answers it reads the draft back. Say **"confirm"** or a change such as
   **"change the location to the second-floor library"**.
4. Copy or download the report.

If the mic is blocked or the browser has no speech recognition, type into the box. Typed answers
go through the same dialogue, and the draft is kept.

**Microphone check:** http://localhost:8000/mic-check.html has 10 scored test sentences. Edit
the place names in [`public/mic-check/utterances.mjs`](public/mic-check/utterances.mjs) first.

## Tests

```bash
node --test tests/*.test.mjs        # or: npm test   (tested with Node 22)
```

- `tests/dialogue.test.mjs` covers the dialogue and report logic: early confirmation, scoped correction, ambiguous correction, corrected output, re-confirmation after an edit, reset, and number redaction.
- `tests/ui-simulated.test.mjs` loads the real `public/app.mjs` against a **fake** DOM and fake speech objects. It covers typed input through export, double-clicks, silence, denied mic, and reset during listening. It is a wiring check, not a browser test.
- `tests/score.test.mjs` covers the mic-check scorer.

Results, plus the checks that still need a real microphone and a second person, are in
[`docs/TESTING.md`](docs/TESTING.md).

## Where things are

| What | File |
|---|---|
| Everything the app says (capture, review, correction, recovery, confirmation) | [`public/prompts/dialogue.mjs`](public/prompts/dialogue.mjs) |
| Speech settings (language, click-to-speak mode, on-device flag, timeouts) | [`public/config/speech.mjs`](public/config/speech.mjs) |
| Dialogue state machine (pure functions) | [`public/lib/dialogue.mjs`](public/lib/dialogue.mjs) |
| Report text and file name | [`public/lib/report.mjs`](public/lib/report.mjs) |
| Browser speech adapter (one listen per click; speak and wait) | [`public/lib/speech.mjs`](public/lib/speech.mjs) |
| UI wiring and turn-taking | [`public/app.mjs`](public/app.mjs) |
| Mic check page | [`public/mic-check.html`](public/mic-check.html), [`public/mic-check/`](public/mic-check/) |
| Build prompt given to Claude Code | [`prompts/BUILD_PROMPT.md`](prompts/BUILD_PROMPT.md) |
| Why this problem and stack | [`docs/DECISIONS.md`](docs/DECISIONS.md), [`RESEARCH.md`](RESEARCH.md) |

## How a turn works

`Speak` click → `listenOnce()` (a new recognizer, stops after a pause) → final transcript shown →
`handle(state, text)` returns the new state and the reply → reply shown and spoken → `Speak`
re-enabled. The microphone is never on while the app talks. Every action takes a new "epoch".
A late result from before a Reset or a typed answer is ignored.

## Known limits

- **Browsers:** speech recognition needs a browser that exposes `SpeechRecognition` or `webkitSpeechRecognition`. Only Chrome on Windows is in the test plan. Firefox has no recognition, so the app falls back to typing.
- **Audio leaves the device by default:** unless an on-device language pack is installed, Chrome may send audio to Google's speech service. That also means it needs a network connection.
- **English (India) only.** One language per turn. Hindi–English mixed speech isn't handled.
- **No barge-in.** You can't interrupt the app by speaking. Typing or Reset interrupts it.
- **The parser is pattern-based**, not an LLM. Phrasings outside the patterns get a help prompt. "Change the colour…" is deliberately treated as ambiguous, because colour could belong to the item or the detail.
- **Splitting "with":** an item answer like "a bag with a red tag" is split into item + detail. That can misfire ("a bag with my friend"). The readback shows the result so it can be corrected.
- **Clashing-day check** only knows today, yesterday, tomorrow, and the day before yesterday. Weekday names aren't cross-checked. When it asks, the student's reply is stored as said. If they only say "today", the rough time is lost unless they repeat it.
- **Conflicting-wording check** is a word list ("not a", "I mean", "and yeah", "after that", "confirm", …). A genuine value containing one of those words, such as "near the gate, not the canteen", gets asked about once more.
- **Number redaction** only removes runs of 6 or more digits. Numbers spoken as words would not be caught.
- **Voices vary by device.** The app uses an `en-IN` voice if Windows/Chrome has one, otherwise the default.
- **No persistence.** Reloading the page loses the draft.
- **Not verified:** which channel a specific campus accepts reports through. The report fields follow published campus lost-item forms. See `docs/DECISIONS.md`.

## Fallback (documented, not built)

If Chrome's recognition fails repeatably in the mic check, the planned fallback is Deepgram Nova-3
streaming (keyterm boosting for place names, `en-IN`), keeping browser speech synthesis. It would
need an account and a small server to issue short-lived tokens. `public/lib/speech.mjs` is the only
module that would change. See `RESEARCH.md` §6.
