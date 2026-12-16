# Testing

Status key: **RAN** = actually executed, result recorded. **PENDING** = needs your microphone or a
second person. Nothing below is filled in on anyone's behalf.

## 1. Automated checks (RAN, 2026-12-16, Node 22.23.1)

Command: `node --test tests/*.test.mjs` → **51 tests, 51 pass, 0 fail** (last run after the vague-field fix from the second-person trial).

| Requirement | Test(s) |
|---|---|
| Early confirmation is refused during capture, nothing stored | `dialogue` #4 |
| Scoped correction changes only the named field and reads the revised draft back | `dialogue` #5 |
| "change location" then a separate answer | `dialogue` #6 |
| Ambiguous correction asks which field ("change the colour to black", "it was the canteen", "change the location and time", plain "no") | `dialogue` #7, #8 |
| Unrelated speech in review changes nothing | `dialogue` #9 |
| "No, the time is wrong" asks for the new time instead of storing "wrong" | `dialogue` #18, #19 |
| Report built from the confirmed draft; no "submitted/received/found" wording | `dialogue` #10 |
| Corrected report output | `dialogue` #11 |
| Editing after confirmation hides the old report until re-confirmed | `dialogue` #12, #13 |
| Reset clears draft and report | `dialogue` #14 |
| Long numbers (IDs, phones) removed with a spoken reason | `dialogue` #15 |
| Uncertain wording kept ("near the library, I think", "around four yesterday") | `dialogue` #2 |
| Typed UI through export: start → capture → correct → confirm → copy → download (.txt content = report) → edit → stale notice → re-confirm → reset | `ui-simulated` #44 (fake DOM) |
| Double-click on Speak starts only one recognition | `ui-simulated` #45 (fake speech) |
| Silence (`no-speech`), denied mic (`not-allowed`), `network` show recovery text and keep the draft | `ui-simulated` #46 (fake speech) |
| Typed answer during listening takes over; no stale message | `ui-simulated` #47 (fake speech) |
| Reset during listening drops the late result; nothing spoken or logged | `ui-simulated` #48 (fake speech) |
| Mic-check scorer matches digits and hyphen variants, and names missing words | `score` #41–43 |
| **Mic run 1:** time with clashing days (`tomorrow's Early this morning around 10:00`) is not stored; one clarification question; the reply is stored; only it reaches the report | `dialogue` #20, #21, #24; `ui-simulated` #49 |
| A bare-day reply ("today") is kept as said; a still-clashing reply is asked about again | `dialogue` #22 |
| Valid approximate times accepted in one turn ("around ten this morning", "yesterday afternoon", "last night or early this morning", "the day before yesterday around noon", …) | `dialogue` #23 |
| **Mic run 1:** `Change the item to umbrella not a umbrella and yeah after that comfortable` keeps the current item and every other field, and asks for just the replacement; "umbrella" then applies | `dialogue` #25, #26, #28; `ui-simulated` #49 |
| Clean `change the item to umbrella` still works in one turn | `dialogue` #27 |
| **Later mic run:** `change the item to a water bottle and last seen to nearby classroom` changes nothing and asks "I heard changes to the item and where you last saw it. Which would you like to change first?" | `dialogue` #29, #33; `ui-simulated` #50 |
| Two-field recovery: "item" or "last seen" asks for that field's replacement; a complete single-field correction applies directly; revised draft read back before confirmation | `dialogue` #30, #31, #32; `ui-simulated` #50 |
| "and" inside one value is not a second instruction ("a black and white umbrella", "between the canteen and the main gate") | `dialogue` #34 |
| Two-field instruction during capture changes nothing | `dialogue` #35 |
| **Second-person trial:** `change the last thing to library` after the which-field question changes no field and asks which field is meant (also during review, and as a bare reply "last thing") | `dialogue` #36, #39, #40; `ui-simulated` #51 |
| Recovery after it: `change the location to library`, or the bare reply "location" | `dialogue` #37, #38; `ui-simulated` #51 |

**Mutation check (RAN):** I temporarily removed two guards and re-ran the suite, then restored
the files (byte-identical, verified with `cmp`).
- No invalidation after confirm → 5 failures.
- No stale-event check in `app.mjs` → initially **0 failures**. I tightened the two tests now numbered #47 and #48 to assert nothing stale is spoken or logged. Re-running the mutation then gave 2 failures.

**Mutation check for the mic-run fixes (RAN):** switching off the clashing-day check → 5 failures (#20, #21, #22, #24, #49). Switching off the conflicting-wording check → 4 failures (#25, #26, #28, #49). Files restored and verified with `cmp`.

**Mutation check for the two-field fix (RAN):** switching off the second-instruction check → 8 failures (#29–#35, #50). File restored and verified with `cmp`.

**Mutation check for the vague-field fix (RAN):** putting back the loose matching gives 7 failures (#8, #36–#40, #51). File restored and verified with `cmp`. I also re-ran 13 earlier phrasings ("change the location please", "the place was the canteen", "update when to this morning", "change the description to …", …) and they resolve to the same fields as before.

**Exploratory parser probe (RAN):** I fed 13 extra phrasings to `parseCorrection`. One bug turned up: "no, the time is wrong" stored the word "wrong" as the new time. Fixed in `public/lib/dialogue.mjs` (`NOT_A_VALUE`) with regression tests #18–19.

**What the simulated UI tests do not prove:** they use a fake DOM and fake speech objects
(`tests/helpers/fake-browser.mjs`). They check the app's wiring. They do not check Chrome's real
recognition, timing, voices, permission prompts, layout, or clipboard and download behaviour.
No real browser automation was available in this WSL environment.

**Serving check (RAN):** with `python3 -m http.server 8000 --directory public` running in WSL,
Windows `curl.exe` fetched `/`, `/app.mjs`, every module, `/styles.css`, `/mic-check.html`, and
`/mic-check/check.mjs` from `http://localhost:8000`. All returned 200, and `.mjs` files were
served as `text/javascript`, which module scripts need. This shows Windows can reach the WSL
server. It does not show that the microphone works.

## 2. Synthetic demo inputs (fictional)

Used in the automated tests; safe to reuse in demos.

| Turn | Typed or spoken input |
|---|---|
| Item | `a black backpack with a red keychain` (fills item + detail) |
| Detail | `red star keychain on the zip` |
| Location | `near the library, I think` |
| Time | `around four yesterday` |
| Correction | `change the location to the second-floor library` |
| Field-only correction | `change location` → `Block C canteen` |
| Ambiguous | `change the colour to black` → `the detail` |
| Confirm | `yes, confirm` |
| Edit after confirm | `change the time to around five` → `yes` |

## 3. Microphone check: PENDING (you, Windows Chrome)

Page: http://localhost:8000/mic-check.html. First edit rows 5–7 in
`public/mic-check/utterances.mjs` to use real campus place names. Pass target: **≥ 8/10**.
Paste the page's "Copy results as Markdown" output here.

```
Date / time:
Chrome version (chrome://version):
Microphone (built-in / headset):
Room noise (quiet / fan / people talking):
Voice reported by the page:
```

| # | Expected (say) | Must hear | Actual transcript | Result |
|---|---|---|---|---|
| 1–10 | *pending* | | | |

Failures (expected words → actual transcript):
- *pending*

Hinglish: **not tested**. Only needed if your tester needs it.

## 4. Full spoken flow in the app

### Run 1: RAN (your real microphone, Windows Chrome, before the fixes)

As you reported it. Date/time, Chrome version, mic and room noise weren't recorded.

| Check | Result |
|---|---|
| Reached spoken confirmation | **Yes** |
| Item correction | **Succeeded on retry.** The first attempt was heard as `Change the item to umbrella not a umbrella and yeah after that comfortable`, and the whole phrase was stored as the item. |
| Approximate time | **Failed.** Heard as `tomorrow's Early this morning around 10:00`. It was read back and **exported** with the clashing days. |
| Other checks (first question heard, readback matching the panel, download) | Not reported |

**Changes after run 1** (`public/lib/dialogue.mjs`, `public/prompts/dialogue.mjs`):
- A time answer that names clashing days (today, yesterday, tomorrow, day before yesterday) isn't stored. The app asks one question (`PROMPTS.timeDayConflict`) and waits. It never picks a day. Answers that say they're unsure ("last night *or* this morning") are kept.
- An inline correction containing self-repairs or extra commands ("not a", "and yeah", "after that", "I mean", "confirm", …) keeps the current value and asks for just the replacement (`PROMPTS.replacementUnclear`). Clean commands still apply in one turn.

### Later run: two-field correction: RAN (your real microphone, Windows Chrome, during review)

As you reported it. Date/time, Chrome version, mic and room noise weren't recorded. You didn't report
whether this run also retested the Run 1 fixes, so Run 2 below stays pending.

| Check | Result |
|---|---|
| Two-field correction | **Failed.** Heard as `change the item to a water bottle and last seen to nearby classroom`. The app stored `water bottle and last seen to nearby classroom` as the item and left Last seen unchanged. |

**Cause:** `parseCorrection()` took everything after the first "to" as the item's new value.

**Change after this run** (`public/lib/dialogue.mjs`: `secondFieldIn()`, `singleOrMultiple()`, `askWhich()`; `public/prompts/dialogue.mjs`: `multipleChanges`, `FIELDS[*].heardAs`): before anything is applied, the new value is checked for a second field instruction ("and/also/then" + a field name + "to/is/was/should be"). If there is one, nothing changes and the app asks which to change first. A plain "and" inside a value doesn't count.

### Two-field fix: live result from the second-person trial (section 5)

**Passed live.** The app asked which field to change first, and the tester then changed the item
and the time in separate turns. The exact sentence the tester used wasn't recorded here. The
scripted rows below weren't run as written.

### Two-field fix: scripted live retest PENDING

| Check | Result |
|---|---|
| Two-field sentence → "I heard changes to the item and where you last saw it…", draft unchanged | pending |
| "item" → asked for the item → "a water bottle" → readback shows the new item, Last seen unchanged | pending |
| "change the last seen to nearby classroom" works in one turn | pending |
| "change the item to a black and white umbrella" works in one turn | pending |

### Completed voice run: RAN (your real microphone, Windows Chrome)

As you reported it. Date/time, Chrome version, mic and room noise weren't recorded.

| Check | Result |
|---|---|
| Misrecognition | Chrome heard **"umbrella" as "anabela"**. You caught it in the spoken readback. |
| Single-field correction by voice | **Passed.** The item was corrected by voice, and the other fields were preserved. The exact correction wording wasn't recorded. |
| Spoken confirmation | **Passed** |
| Report generation | **Passed.** The final report showed "umbrella", with the other fields preserved. |
| Silence recovery (`no-speech`) | **Passed twice.** The app recovered from two no-speech turns. |
| Multi-field correction | Not covered by this run. **Still pending** (see "Two-field fix" above). |
| Download / copy, clashing-day time, messy inline correction, denied mic | Not reported. **Still pending** (see Run 2 below). |

### Run 2: PENDING (live retest of both fixes)

The completed voice run above passed a single-field correction and report generation. The rows
below test specific fixes and stay pending until each is tried live.

| Check | Result |
|---|---|
| Clashing-day time → clarification question, nothing stored until the reply | pending |
| Messy item correction → item kept, asked for just the item, then "umbrella" applied | pending |
| Clean `change the item to umbrella` works in one turn | pending |
| Spoken "confirm" → report shows the clarified time and corrected item | pending |
| Download opened as a .txt matching the screen | pending |
| Denied mic once (padlock → Microphone → Block): typed fallback worked, draft kept | pending |

## 5. Second-person trial: RAN (Windows Chrome, spoken)

**Scenario card (read this to them; don't demonstrate first):**
> "Pretend you just lost a **green umbrella with a white duck sticker on the handle**. You last had
> it **near the ground-floor photocopy shop, around two this afternoon**. Use this page to make a
> report. When it reads your report back, say you've remembered it was actually **the
> second-floor library**, and fix that. Then save the report."

Let them use a real recent loss instead if they want to. Write down which one they picked.
Don't help unless they're stuck for more than ~20 seconds, and note when you do.

### Trial 1: what you reported

| Observe | Notes |
|---|---|
| Completed a spoken report? | **Yes** |
| Two-field safeguard | **Passed live.** It asked which field to change first. The tester then changed the **item** and the **time** in separate turns. |
| Final report vs scenario card | **Differed on the item and location wording.** The exact final wording wasn't recorded here. |
| Bug observed | After the which-field question, the transcript `change the last thing to library` **overwrote the item with "library"**. |
| Real loss or scenario card? | Not recorded |
| Where did they hesitate? | Not recorded |
| Did recognition mishear anything else? (expected → heard) | Not recorded |
| Did they use typing? | Not recorded |
| Did they find Download/Copy without help? | Not recorded |
| Time from Start to download | Not recorded |
| What they said afterwards (verbatim) | Not recorded. No quotes are filled in on the tester's behalf. |
| Where you stepped in, if anywhere | Not recorded |

**Cause of the bug:** while resolving which field to change, the parser looked for field words
*anywhere* in the phrase. "last thing" contains "thing", one of the item's synonyms, so it resolved
to the item.

**Fix** (`public/lib/dialogue.mjs`: `fieldNamedExactly()`, `fieldsListedExactly()`, used in
`parseCorrection()` and `handleChooseField()`): the phrase must *be* a field name, apart from filler
words ("the", "my", "please", "first"). Otherwise the draft is kept and the app asks which field is
meant (`PROMPTS.askWhichField`). It doesn't guess from "last thing". Explicit commands ("change the
location to library") and bare replies ("location", "last seen") still work.

### Vague-field fix: live retest PENDING

| Check | Result |
|---|---|
| After "which first?", `change the last thing to library` → asks which field; no field changes | pending |
| Then `change the location to library` → Last seen = library; item unchanged; revised draft read back | pending |

### Template for another trial

| Observe | Notes |
|---|---|
| Real loss or scenario card? | |
| Where did they hesitate (which screen, which question)? | |
| What did they actually say for the correction (verbatim)? | |
| Did recognition mishear anything? (expected → heard) | |
| Did they use typing at any point? Why? | |
| Did they find Download/Copy without help? | |
| Time from Start to download | |
| What they said afterwards (verbatim) | |
| Where you stepped in, if anywhere | |

## 6. Recording checklist (video under 5 minutes)

- [ ] Do a 10-second test clip first. Both **the tester's voice** and **Chrome's spoken replies** must be audible.
- [ ] Close unrelated tabs and mute notifications. Nothing personal on screen.
- [ ] Show the address bar (localhost or live link) and the privacy note once.
- [ ] **Audible input:** the tester speaks an answer, and the "Latest transcript" panel shows what Chrome heard.
- [ ] **Audible readback:** the app reads the draft aloud while the Draft panel is visible.
- [ ] **Correction:** the tester says the change, the app reads back the revised draft, and the other fields stay the same.
- [ ] **Final report:** the spoken confirm, the report appears, then Download (open the .txt) or Copy.
- [ ] Keep any misrecognition in the take. It's useful for your "what broke" section.
- [ ] Check the length is under 5:00 before uploading.
