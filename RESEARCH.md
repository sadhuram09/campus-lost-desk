# Research: Voice Agent Take-Home (Option 1)

Status: research only. No code, packages, Git, or repo yet. All sources accessed **2026-12-16**.
Labels used throughout:
- **[Doc]**: stated in a first-party page I read (see §9 Sources).
- **[Snippet]**: seen only in a search-result snippet, so not fully verified.
- **[Assumption]**: my inference or a campus-specific guess. Confirm before relying on it.
- **[Needs mic test]**: only a real microphone test on your machine can answer it.
- **[Pending]**: waiting on your interview.

---

## 1. Recommendation (read this first)

**Concept:** Keep **Campus Lost Desk** as the default, but make it conditional on one 5-minute interview. Real campus forms ask for the same small set of fields (item, brand, colour, where, when, description, contact) [Doc: UofT, Cal State LA]. A voice flow that reads those back and lets you fix one by voice is a good fit for that schema. The schema is mostly English nouns and place names, which keeps speech-recognition risk low.

**Why you might switch:** lost items are infrequent. Your tester will probably be **re-enacting a past loss, not using it for a real need**. Many losses also fail because the item never reaches the desk, and no report can fix that. If the interview shows that the person's last loss failed for that reason, or that they can't recall a recent one, switch to **Hostel Fix Request** (§4). It uses the same architecture with a different slot list.

**Stack:** **Primary: Chrome Web Speech API (recognition + synthesis) plus a deterministic slot-filling state machine.** It needs no keys and costs nothing. It can be a static HTTPS live link that a reviewer opens in Chrome or Edge.
**Fallback: Deepgram Nova-3 streaming STT** (keeping browser TTS). It adds keyterm boosting for campus place names and documented Hindi–English code-switching (`language=multi`) [Doc], at about $0.0058/min with a $200 no-card credit [Doc]. It needs a small token server.
**Not recommended for this build:** a managed realtime agent (OpenAI `gpt-realtime-2.1-mini`). Turn-taking is better, but it has no free tier [Doc], needs a server for ephemeral keys, and puts an LLM in charge of the readback. The readback is exactly what must stay exact.

**Switch rule (stack):** run the §6 test sentence 10 times in Chrome on Windows. If fewer than 8 of 10 runs capture the item, colour, and place correctly, with at most one spoken correction, move to the Deepgram fallback. Also switch if a Hinglish sentence is a must-have and fails 3 or more of 5 runs.

**Cheapest next experiment (about 15 minutes, no files):** paste the §6.1 DevTools snippet into Chrome on Windows and speak the test sentences. Then run the 5-minute interview in §5. Together these answer both open questions before you write any code.

### Evidence that could change this

| If you learn... | Then... |
|---|---|
| Tester's last loss failed at "never found / never turned in", or no loss in the last ~12 months [Pending] | Switch the concept to Hostel Fix Request (same code, new slot config). |
| Your campus desk only takes walk-ins or a paper logbook, not text or email [Assumption, unknown] | Keep the concept, but the final action becomes a **"show this screen / read this out" card** plus a WhatsApp/email copy for the student's own record. |
| Web Speech mangles your campus place names in 3+ of 10 runs [Needs mic test] | Switch to Deepgram with `keyterm=` for place names. |
| Tester naturally speaks Hinglish and refuses to switch to English [Pending] | Use Deepgram `language=multi`, or evaluate Sarvam Saaras (codemix mode) [Doc]. |
| Tester wants one long freeform story rather than answering questions [Pending] | Add an LLM extraction step (§7.3). Still not a realtime agent. |

---

## 2. The problem: first-time student workflow

General pattern, built from real campus pages [Doc] plus labelled assumptions:

| # | Step | Evidence | Where the handoff tends to fail |
|---|---|---|---|
| 1 | Notice the loss, often hours later | [Assumption] | Delay means the item has already moved, been turned in elsewhere, or been taken. |
| 2 | Retrace and check the last location | UofT advises checking the location first [Doc] | Doesn't know which building's staff to ask. |
| 3 | Ask around or post in an informal group (WhatsApp/Telegram) | Student-project papers on Indian campuses mention WhatsApp groups and guard logbooks [Snippet]. NUS uses a Telegram channel [Snippet]. | Posts get buried, and there is no structured record. |
| 4 | Find out where "the desk" is | Owners differ by campus: UofT Facilities & Services, Cal State LA campus police, Smith libraries via Chargerback [Doc/Snippet] | **First-timers don't know who owns lost property** [Assumption, but the variation across campuses supports it]. |
| 5 | File a report | Fields: item type, date, brand, colour(s), campus location, detailed description, name, ID, phone, email, address (Cal State LA) [Doc]. UofT asks for details, where you last had it, and how to reach you, plus distinctive features [Doc]. | **Vague descriptions** ("black bag, library") make matching hard. Students may also over-share (Cal State LA warns against SSNs and card numbers [Doc]). |
| 6 | Wait for a match | UofT emails if there is a match and keeps the report for 2 weeks. Items are held up to 6 weeks [Doc]. Cal State LA cross-references and holds items 90 days [Doc]. | The report expires before the item arrives, and there is no follow-up. |
| 7 | Verify and claim | Legal ID and proof of ownership (UofT) [Doc]. In-person verification (Cal State LA) [Doc]. | Can't prove ownership because no distinctive detail was recorded. |

**Where a well-structured report helps:** steps 5 and 7 (specific, distinctive, matchable descriptions, with no sensitive data), and some of step 4 if the student enters the desk's contact themselves.
**Where it doesn't help:** step 1 delay, an item that is never turned in, and the desk's own matching. Be honest about this in your note.

**How common losses are (weak evidence only):** an Indian university survey reportedly found ~82% of ~350 students had lost something on campus and ~24% recovered it via guards or lost-and-found [Snippet, unverified; I could not fetch the paper. Check https://www.ijert.org/ai-powered-lost-found-management-system-a-smart-campus-community-platform-ijertv15is043909 or search "campus lost and found survey 350 students 82%"]. Vendor figures (NotLost: "50% of students lose something") are marketing [Snippet]. **Don't cite either number in your note without opening the source.**

**Campus-specific unknowns (confirm with your campus or tester):** who runs lost property, whether they accept email/WhatsApp/form reports, required fields, how long reports and items are kept, and whether an ID number is required.

---

## 3. Existing examples: the interaction, not the branding

| Example | Interaction | What it does well | Gap this project could fill |
|---|---|---|---|
| UofT Microsoft Forms lost-item report [Doc] | Typed form, then an email if matched, then a booked appointment | Clear process, tips on distinctive features | No readback; the student must already know what details matter |
| Cal State LA police form [Doc] | ~16 typed fields plus CAPTCHA | Structured, matchable, warns about sensitive data | Long, and heavy on a phone right after a stressful loss |
| Chargerback-style systems (e.g., Smith College) [Snippet] | Self-report into a database; staff match against found items | Matching on the desk's side | Intake quality still depends on what the student types |
| Informal WhatsApp/Telegram groups [Snippet] | Free text | Fast and wide reach | Unstructured, gets buried, no record |
| WhatsApp click-to-chat `wa.me/?text=` [Doc] | Prefilled message; the user picks the contact and presses send | Real, documented send path that keeps a human in control | Used here as **our final action**, not as a competitor |

**What this project could do especially well:**
1. **Prompt for what desks actually match on**: distinctive feature, brand, specific place, and time window, instead of an empty description box.
2. **Read back and correct one slot by voice** ("change the colour to navy") without restarting. No form example above does this.
3. **Guard against over-sharing**: never ask for ID numbers by voice, and warn if the student says a long digit string.
4. **Be honest about the handoff**: "Here is your report. You send it." Never "submitted".

---

## 4. Concept comparison

Pick alternatives you can test with **someone you can reach this week**. Frequency and severity are [Assumption] until the interview.

| | **A. Campus Lost Desk** | **B. Hostel Fix Request** | **C. Kirana Voice Order** (for a parent) |
|---|---|---|---|
| User | Student who just lost something | Hostel/PG resident with a broken fan, tap, light, or Wi-Fi | Parent or older relative ordering from a local shop |
| Frequency | Low: a few times a year [Snippet/Assumption] | Medium: monthly? [Assumption] | High: weekly [Assumption] |
| Severity | High per incident (ID, laptop, keys) | Medium, but recurring | Low per order |
| Does speaking help? | Somewhat: describing aloud while stressed or walking; readback catches errors | Somewhat: hands-busy, describe the problem in place | **Strongly**: low typing comfort, natural Hinglish item names |
| Final action | Structured report → copy / email / `wa.me` [Doc] | Complaint with room no., issue, since when, access times → warden WhatsApp/email | Itemised list → `wa.me` to the shopkeeper [Doc] |
| Usefulness of final action | Depends on desk channel [Unknown] | Depends on warden channel [Unknown] | High if the shop takes WhatsApp orders [Assumption] |
| Real use vs re-enactment in demo | **Re-enactment likely** | Real use possible | Real use possible |
| Language risk | Low–medium (English + place names) | Low–medium | **High** (Hinglish, quantities, brand names) |
| Implementation risk (4–6 h) | Low | Low | Medium–high |
| Schema evidence | Strong: real forms [Doc] | Weak [Assumption] | Weak [Assumption] |

**Verdict:** A and B share one engine (slot list + prompts + report template), so the concept can stay open until after the interview at almost no cost. C has the strongest voice rationale but the highest language risk for your time budget. Pick C only if the Hinglish mic test passes on the fallback stack.

**One concrete reason to switch away from A:** your required "tried by another person" evidence will most likely be a role-play of a past loss. B can produce a real request your tester actually sends.

---

## 5. Interview: three neutral questions and a 5-minute plan

**Questions** (ask about past behaviour; don't pitch the idea):
1. "Tell me about the last time you lost something at college. What was it, and roughly when?"
2. "Walk me through what you actually did after you noticed. Who did you contact first, how, and what did you tell them?"
3. "Where, if anywhere, did you get stuck or give up? What happened in the end?"

**5-minute plan:**
| Time | Do | Listen for |
|---|---|---|
| 0:00–0:30 | "I'm researching how students deal with lost items. No right answers. Okay if I take notes?" | Consent |
| 0:30–2:00 | Q1, then Q2 | Recency, channel used (guard, WhatsApp, office, nobody), what details they gave |
| 2:00–3:15 | Q3. Probe: "What would you have needed at that moment?" (don't suggest voice) | Stuck point: *where to go*, *what to say*, or *item never found* |
| 3:15–4:15 | Neutral probe for B: "In the last month, did you have to report or request anything to the hostel or admin? How did that go?" | Frequency and channel for concept B |
| 4:15–5:00 | "Could I show you a rough prototype in a day or two?" Note the exact phrases they used. | Willingness to test; vocabulary for prompts |

**Record template (fill in; stays [Pending] until then):**
```
Date / person (role only):
Last loss — what / when / where:
Actions taken, in order:
Stuck point (where-to-go | what-to-say | never-found | none):
Language they spoke naturally (English / Hinglish / other):
Concept B signal (yes/no, channel, frequency):
Verbatim quotes:
Decision: A | B | C
```

**Decision rule:** stuck point is *what-to-say* or *where-to-go* → **A**. Stuck point is *never-found*, or no loss in ~12 months, but B signal is yes → **B**. Both weak → **A** (strongest schema evidence), and state the re-enactment caveat in your note.

---

## 6. Technical options

### 6.0 Summary

| | **1. Browser Web Speech + deterministic** | **2. Managed STT (Deepgram) + browser TTS + deterministic** | **3. Managed realtime agent (OpenAI gpt-realtime-2.1-mini)** |
|---|---|---|---|
| Setup to first transcript (my estimate) | ~15 min | ~45–75 min (account, token server) | ~60–90 min (billing, ephemeral-key server, session config) |
| Account / keys / billing | None | Account; $200 credit, "no credit card required" [Doc] | Paid account: free tier "Not supported" [Doc] |
| Documented cost | $0 | Nova-3 streaming: $0.0048/min mono, $0.0058/min multi; keyterm +$0.0013/min [Doc] | Audio $10 / 1M input, $20 / 1M output; user audio = 1 tok/100 ms, assistant = 1 tok/50 ms [Doc] |
| Cost per 3-min session (my arithmetic) | $0 | ~$0.02 | ~$0.05–0.20, depending on context re-billing and caching (not a documented figure) |
| Chrome on Windows, WSL localhost | `localhost` is a secure context [Doc]. WSL2 NAT mode serves Windows Chrome at `localhost` [Doc]. Works with prefix `webkitSpeechRecognition` [Doc pattern] | Same localhost rules. Mic via `getUserMedia` | Same, plus WebRTC |
| Indian English | `lang='en-IN'` settable [Doc]. Accuracy [Needs mic test] | `en-IN` supported on Nova-3 [Doc] | Not stated in pages read [Needs mic test] |
| Hindi–English mixing | One `lang` per session; no documented code-switching [Assumption] | `language=multi` includes `hi` and `en` [Doc]; docs recommend `endpointing=100` [Doc] | Not stated [Needs mic test] |
| Noise and place names | `phrases` biasing exists in spec, boost 0–10 [Doc]; Chrome support unclear [Needs test] | Keyterm prompting: up to 100 terms / 500 tokens, works with multilingual [Doc] | 2.1 claims "improved alphanumeric recognition, silence and noise handling" [Doc]; no keyword biasing found |
| Turn-taking | Half-duplex: you stop recognition while TTS speaks. No barge-in. | Endpointing default 10 ms; `UtteranceEnd` 1000–5000 ms [Doc]; client-side logic advised [Doc] | `server_vad` or `semantic_vad` (eagerness low/med/high = 8 s / 4 s / 2 s max timeout) [Snippet + Doc]; built-in interruption |
| Correction | Deterministic: parse "change X to Y" | Same | LLM interprets it, so the readback might paraphrase or drift [Assumption] |
| Silence / permission recovery | Error codes `no-speech`, `not-allowed`, `audio-capture`, `network`, `language-not-supported`, `service-not-allowed` [Doc] | Your code handles `getUserMedia` errors and socket close | Your code handles WebRTC and mic errors; VAD timeouts |
| Audio data path | Browser decides: "your audio might be sent to a server-based recognition service" [Doc]. Chrome 139+ can force on-device with `processLocally` [Doc]; otherwise Chrome prefers on-device if installed, else cloud [Snippet: Chromium bug] | Mic → browser → Deepgram (direct with temporary token, or through your proxy). Retention: unverified | Mic → WebRTC → OpenAI. Retention not stated in pages read |
| Reviewer reproducibility | Best: static HTTPS link, Chrome/Edge. Firefox lacks support [Snippet: caniuse] | Live link spends your credit and needs rate limiting; repo users need their own key | Same as 2, but costlier per session |
| Main risk | Recognition quality outside your control; Chrome-only | Token-server plumbing eats time | Cost, nondeterministic readback, setup time |

**Other options I saw but didn't evaluate fully:** Azure Speech (en-IN and hi-IN STT [Doc]; en-IN/hi-IN neural voices [Doc summary-level]; free F0 tier 5 h STT and 0.5 M TTS characters per month [Doc]; paid prices didn't render). Sarvam (Saaras v4 STT with "codemix" output mode, 22 Indian languages + English, ₹0.49/min, ₹100 free credit [Doc]). OpenAI "GPT-Live", priced per minute ($0.05/min active [Doc: pricing page]), which I didn't explore. **Deepgram Aura TTS has no Indian English or Hindi voice** [Doc], so keep browser TTS with the fallback.

### 6.1 Cheapest experiment: DevTools test (no files, about 10 minutes)

In **Chrome on Windows**, open `https://example.com`, press F12 → Console, and paste:

```js
const R = window.SpeechRecognition || window.webkitSpeechRecognition;
const r = new R(); r.lang = 'en-IN'; r.interimResults = false; r.maxAlternatives = 3;
r.onresult = e => console.log([...e.results[0]].map(a => `${a.transcript} (${a.confidence?.toFixed(2)})`));
r.onerror  = e => console.warn('error:', e.error);
r.onend    = () => console.log('ended');
r.start();   // allow the mic prompt, speak, wait ~2 s of silence
```
Run `r.start()` again for each utterance. Then check on-device support and voices:
```js
(window.SpeechRecognition?.available?.({langs:['en-IN'], processLocally:true}) ?? Promise.resolve('API absent')).then(console.log);
speechSynthesis.getVoices().filter(v => /en-IN|hi/.test(v.lang)).map(v => v.name + ' ' + v.lang);  // run twice; Chrome loads voices async
```
Afterwards, revoke the mic permission for example.com (padlock → Site settings).
Later, repeat on a WSL-served page: `python3 -m http.server 8000` in WSL, then open `http://localhost:8000` in Windows Chrome. This confirms the localhost permission path [Needs mic test]. Also check Windows Settings → Privacy → Microphone [Assumption: may block the browser].

**Test sentences** (swap in your real campus place names):
1. *"I lost a navy blue HP laptop bag near the main library reading hall on the second floor, around four thirty yesterday evening. It has a red keychain."*
2. Correction: *"Change the colour to black."*
3. Place-name stress: *"[Your hostel name] mess, near the [your block name] gate."*
4. Hinglish (only if your tester needs it): *"Mera blue Milton water bottle canteen ke paas chhoot gaya, kal shaam ko."* Try both `en-IN` and `hi-IN`.
5. Silence: start, say nothing for 10 s → expect `no-speech`. Block the mic → expect `not-allowed`.

**Pass/fail (observable):**
- **Pass:** in ≥8 of 10 runs of sentence 1 (5 quiet, 5 with a fan or background talk), the top transcript contains the item ("laptop bag"), colour ("navy blue"), and place ("library") exactly or fixable with one correction. Sentence 2 is captured as "change the colour to black" in ≥4 of 5 runs. Errors fire as documented.
- **Switch to fallback** if place names fail in ≥3 of 10 runs, if Hinglish is a must-have and fails ≥3 of 5, or if the final result regularly arrives more than ~2 s after you stop speaking.

---

## 7. Minimum scope and design

### 7.1 Smallest useful workflow (Concept A)
1. Tap **Start** (a user gesture; mic permission is requested here). Speak a greeting and a one-line privacy note: "Don't say ID or card numbers."
2. "What did you lose?" → fill `item`.
3. Ask only for missing slots, one per turn: `colour_brand`, `distinctive_feature`, `last_seen_place`, `when`.
4. Contact (`name`, `email/phone`) is **typed**, not spoken, because spoken digits and emails are error-prone [Assumption].
5. **Readback:** "You lost a navy blue HP laptop bag with a red keychain, last seen in the main library reading hall, around 4:30 pm yesterday. Is anything wrong?"
6. **Correction:** "Change the colour to black" → update one slot → read back only the changed slot → confirm.
7. **Final action:** show the report with **Copy**, **Email** (`mailto:` with prefilled body; recipient entered by the student), and **WhatsApp** (`https://wa.me/?text=…` [Doc]). Label it clearly: *"Not submitted. You send this yourself."*

### 7.2 Where deterministic state earns its place
- Which slot is missing and what to ask next.
- The readback text (a template, so it is exact and repeatable).
- Applying corrections to one slot and confirming them.
- Report generation, the never-claim-submission wording, and the sensitive-digit warning.
- Error recovery: `no-speech` → re-prompt once, then show a "Tap to answer" button. `not-allowed` → show typed-input fallback plus instructions to re-enable the mic.

### 7.3 Where an LLM earns its place (optional, hour 3+ only)
- **Pulling several slots from one freeform sentence** (test sentence 1 fills 5 slots in one go). A keyword/regex parser handles slot-at-a-time answers. It struggles with narratives.
- **Interpreting loosely phrased corrections** ("actually it wasn't the library, it was the canteen").
- **Hinglish normalisation** for Concept C.
Constraint: the LLM only returns JSON slot updates, which the state machine validates. It never writes the readback or the report. It needs a server-side key, so it adds a serverless function. Without it, v1 still works.

### 7.4 Starter architecture (contingent on decision)
```
comsync-voice-agent/
  index.html            # Start button, transcript log, slot panel, report card
  src/
    app.js              # wires UI ↔ dialogue ↔ speech; half-duplex turn loop
    dialogue.js         # pure functions: nextPrompt(state), applyAnswer(state, text), applyCorrection(state, text), readback(state)
    stt/webspeech.js    # adapter: start(), stop(), onFinal(cb), onError(cb)
    stt/deepgram.js     # same interface (fallback only)
    tts.js              # speechSynthesis queue; picks en-IN voice if present, else default; resolves when speech ends
    report.js           # text template, mailto + wa.me builders, digit-scrub warning
  config/
    lost-desk.json      # slots, prompts, synonyms, report template  ← concept swap = new JSON
    hostel-fix.json     # (only if Concept B chosen)
  server/token.js       # fallback only: mints short-lived Deepgram token
  tests/dialogue.test.js# scripted transcripts → expected slots/readback (no mic needed)
  README.md             # how to run, browser support, data path, limits
```
Turn loop: `speak(prompt)` → wait for TTS end → `stt.start()` → final result → `stt.stop()` → `dialogue.apply*` → repeat. Stopping recognition while TTS plays keeps the app from hearing its own voice. There is no barge-in in v1; state that in the README.

### 7.5 Acceptance criteria
1. In Windows Chrome via WSL `localhost`, **and** on the deployed HTTPS link, a first-time user reaches a finished report in **≤ 3 minutes** with no instructions beyond the screen.
2. The readback matches the slot panel word for word (template-driven).
3. One spoken correction changes exactly one slot, and the readback of that slot reflects it.
4. `no-speech` re-prompts once, then offers a tap-to-answer or type option. Mic denied → typed fallback works end to end.
5. Report includes item, colour/brand, distinctive feature, place, time, and contact. Copy, mailto, and wa.me all open with the correct prefilled text.
6. The UI and spoken words never say "submitted", "sent to the desk", or similar. No integration is claimed anywhere.
7. Saying a 6+ digit number triggers a "don't share ID or card numbers" warning and the digits are not stored.
8. `tests/dialogue.test.js` passes for ≥ 5 scripted transcripts, including one correction.
9. The README states browser support (Chrome/Edge desktop), where audio goes, and known limits (no barge-in, accent and noise caveats).
10. At least one other person completes the flow on video. Their unedited comments go into your note.

---

## 8. Time budget (4–6 h)

| Block | Time | Output |
|---|---|---|
| Research (done) + review this doc | 0:30 | Decision on concept and stack |
| §6.1 DevTools mic test + §5 interview | 0:30 | Pass/fail numbers, interview notes, concept choice |
| Scaffold + Web Speech adapter + TTS + half-duplex loop | 1:00 | Spoken Q&A working on localhost |
| Dialogue state machine + readback + correction + tests | 1:00 | Criteria 2, 3, 8 |
| Report card + mailto/wa.me + error handling | 0:45 | Criteria 4–7 |
| Deploy static HTTPS link + README | 0:30 | Live link |
| Tester session + video (< 5 min) | 0:30 | Criterion 10 |
| Note (you write) | 0:30 | Submission |
| **Total** | **~5:15** | Buffer: ~45 min. The first thing to cut is the LLM extraction (§7.3). |

If the fallback stack is triggered, add ~45 min for Deepgram and the token server, taken from the buffer.

---

## 9. Sources (accessed 2026-12-16)

| URL | What it establishes | Verification |
|---|---|---|
| https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API/Using_the_Web_Speech_API | Browser decides where recognition runs; audio "might be sent to a server-based recognition service"; prefixed constructor pattern; on-device needs a one-time language pack | Fetched |
| https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition | "Limited availability"; properties `lang`, `continuous` (default false), `interimResults`, `maxAlternatives` (default 1), `phrases`, `processLocally` | Fetched |
| https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/processLocally | `processLocally`, `available()`, `install()`; missing pack → `service-not-allowed` | Fetched |
| https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognitionErrorEvent/error | Error codes listed in §6.0 | Fetched |
| https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts | `http://localhost` is a secure context | Fetched |
| https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis | Voices are device-dependent; Chrome needs `voiceschanged` before `getVoices()` | Fetched |
| https://developer.chrome.com/release-notes/139 | Chrome 139 (stable Aug 2025) added on-device Web Speech recognition and on-device/cloud choice | Fetched |
| https://developer.chrome.com/release-notes/150?hl=en | `quality` option (command/dictation/conversation) with `processLocally`; page calls it "proposed" | Fetched |
| https://issues.chromium.org/issues/521896368 | With `processLocally=false`, Chrome prefers on-device if installed, else cloud | Snippet only |
| https://caniuse.com/mdn-api_speechrecognition_processlocally | Firefox has no support | Snippet only |
| https://learn.microsoft.com/en-us/windows/wsl/networking | WSL2 NAT mode: Windows browser reaches WSL server at `localhost`; mirrored mode details | Fetched |
| https://deepgram.com/pricing | Nova-3 PAYG streaming $0.0048 mono / $0.0058 multi per min; Aura-2 $0.030/1k chars; keyterm $0.0013/min; $200 credit, no card | Fetched |
| https://developers.deepgram.com/docs/models-languages-overview | Nova-3 supports `en-IN` and `hi`; multilingual list includes `hi` | Fetched |
| https://developers.deepgram.com/docs/multilingual-code-switching | `language=multi`; recommends `endpointing=100` | Fetched |
| https://developers.deepgram.com/docs/keyterm | Keyterm prompting: Nova-3 mono and multi, up to 100 terms / 500 tokens | Fetched |
| https://developers.deepgram.com/docs/endpointing, https://developers.deepgram.com/docs/utterance-end | Endpointing default 10 ms; UtteranceEnd 1000–5000 ms, needs interim results | Fetched |
| https://developers.deepgram.com/docs/tts-models | Aura voices: no Indian English or Hindi listed | Fetched |
| https://developers.deepgram.com/docs/token-based-auth | Browser auth without exposing the key | **Fetch failed: unverified. Check this page for the token endpoint and TTL.** |
| https://developers.openai.com/api/docs/models/gpt-realtime-2.1-mini.md | Audio $10 / 1M input, $0.30 cached, $20 output; 128k context; free tier "Not supported" | Fetched |
| https://developers.openai.com/api/docs/models/gpt-realtime-2.1.md | Audio $32/$64; improved alphanumeric, silence, and noise handling | Fetched |
| https://developers.openai.com/api/docs/models/gpt-realtime | `gpt-realtime` marked Deprecated | Fetched |
| https://developers.openai.com/api/docs/guides/realtime-costs.md | 1 token/100 ms user audio, 1 token/50 ms assistant audio; per-Response billing | Fetched |
| https://developers.openai.com/api/docs/guides/realtime-vad.md | `server_vad` (default) / `semantic_vad`; eagerness; `create_response` / `interrupt_response` | Fetched |
| https://developers.openai.com/api/docs/guides/voice-webrtc.md | Ephemeral key via `POST /v1/realtime/client_secrets`, SDP to `/v1/realtime/calls`; keep the standard key server-side | Partly (ephemeral details from a summary of the page's second half) |
| https://developers.openai.com/api/docs/pricing.md | Realtime and transcription prices; GPT-Live per-minute pricing | Fetched |
| https://azure.microsoft.com/en-us/pricing/details/cognitive-services/speech-services/ | F0: 5 h STT/month, 0.5 M neural TTS characters/month; paid prices didn't render | Fetched (partial) |
| https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support?tabs=stt | en-IN and hi-IN STT supported; en-IN/hi-IN voice names | Fetched (voices from a summary) |
| https://docs.sarvam.ai/, https://www.sarvam.ai/api-pricing | Saaras v4 codemix mode; ₹0.49/min STT; ₹100 free credit | Fetched |
| https://faq.whatsapp.com/5913398998672934 | `https://wa.me/<number>?text=…` and `https://wa.me/?text=…` (pick contact) | Fetched |
| https://www.fs.utoronto.ca/lost-found | Report fields and tips, email matching, report kept 2 weeks, items 6 weeks, ID to claim | Fetched |
| https://www.calstatela.edu/police/lost-item-report | Full field list, sensitive-info warning, in-person verification, 90 days | Fetched |
| https://www.chargerback.com/how-it-works.asp, https://libraries.smith.edu/news/have-you-lost-something | Self-report plus database matching model | Snippet only |
| https://www.ijert.org/ai-powered-lost-found-management-system-a-smart-campus-community-platform-ijertv15is043909 | Indian campus loss/recovery figures, WhatsApp-group pattern | **Snippet only: unverified** |
| https://lostandfound.ucla.edu/, https://police.psu.edu/lost-and-found, https://ijetms.in/Vol-8-issue-3/Vol-8-Issue-3-18.pdf | Additional campus processes and Indian survey | **Fetch failed: unverified** |

### Open checks for you
- Deepgram temporary-token endpoint and TTL: https://developers.deepgram.com/docs/token-based-auth
- Data retention for each vendor: OpenAI (search "OpenAI API data controls your data"), Deepgram (search "Deepgram data retention policy"), and Google's Chrome speech service (search "Chrome Web Speech API privacy Google servers").
- Safari support for `webkitSpeechRecognition`: check https://caniuse.com/speech-recognition
- Whether your Windows install has an en-IN TTS voice: §6.1 snippet.
- Your campus: who runs lost property and which channel they accept. Ask your tester or the security/admin office.
