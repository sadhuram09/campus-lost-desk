# Build prompt (Claude Code)

This is the instruction given to Claude Code to build the app, saved as written.
It is separate from the runtime prompts the app speaks, which live in
[`public/prompts/dialogue.mjs`](../public/prompts/dialogue.mjs). The earlier research
instruction produced [`RESEARCH.md`](../RESEARCH.md).

---

Read RESEARCH.md in this WSL project and build Campus Lost Desk for
Comsync’s Forward Deployed Engineering Intern take-home, Option 1.

Brief:
https://docs.google.com/document/d/1ElIjyDGcofOzVumJZsUoJHjwIy_0mC8dDpkD2Au_ioM/edit?usp=sharing

Comsync expects a real spoken conversation, a useful result, and at
least one user other than me. The submission requires a demo video
under five minutes or a live link, a shareable repo with code, prompts
and configs, and a short note I will write myself. The total assignment
budget is 4–6 hours, including the research already done.

DECISION

Build Campus Lost Desk with Chrome speech recognition and speech
synthesis and a deterministic dialogue. The app prepares a report the
student can show or copy into the appropriate campus reporting channel.
Our campus’s actual process remains unverified. Do not claim that the
desk received anything, that an item was found, or that we integrated
with a campus system.

Use published campus forms as evidence for the report fields. Do not
cite unverified survey statistics or claim that existing forms require
a restart to edit information. Keep Deepgram as a documented fallback.
Do not add it unless I report repeatable Chrome failures and we decide
it is worth the extra setup.

FIRST CHECKPOINT — TRY THE VOICE PATH ON MY MACHINE

Make a tiny localhost microphone check I can open in Windows Chrome
while the server runs in WSL. Give me the exact serve command and URL.
Use en-IN and show the final transcript and the spoken reply. This
should be a small page or a minimal slice of the eventual app.

Give me ten short utterances covering an item and identifying detail,
approximate time, actual campus place names, a correction, and a
confirmation. Score whether the meaning-critical detail was captured.
Aim for at least 8/10 and require one complete spoken correction and
confirmation. Test Hinglish separately only if my user needs it.
Record failures with the expected words and the actual transcript.

Give me this checkpoint as soon as the page runs. If I have not reported
the result yet, continue building the provider-independent dialogue and
report logic. Mark microphone verification as pending.

THE PRODUCT FLOW

1. The student clicks Start and hears the first question. Collect the
   item and a distinguishing detail, the last-seen location, and the
   approximate time. Preserve uncertainty such as “around four” or
   “near the library.” Avoid asking for names, phone numbers, student
   IDs, or other information the prototype does not need.
2. Speak and display a readback from the same structured draft. Show the
   latest transcript so the student can catch a misheard place name.
3. During review, support a scoped correction such as “change the
   location to the second-floor library.” Also support “change
   location” followed by a separate answer. If a correction is
   ambiguous, ask which field to change. Keep the other fields
   intact and read the revised draft back.
4. Require explicit confirmation during review. Produce a clean,
   selectable report the student can show or copy, with a plain-text
   download. Editing after confirmation must invalidate the old
   report until the student confirms again. Reset clears the draft.
5. Use click-to-speak for each user turn. Wait for recognition to end
   before playing the reply, and prevent listening while the app
   speaks. Handle double-clicks, stale events after reset, silence,
   permission denial, network errors, and unsupported browsers.
   Provide typed input through the same dialogue logic so the
   person can recover without losing the draft.

IMPLEMENTATION AND FILES

Use a small static HTML/CSS/JavaScript app that can run locally without
secrets or a build step. Keep dialogue transitions, speech handling, and
report formatting separate. Use accessible controls and explain that the
browser speech service may process audio. Use fictional demo data and
keep session data in page memory.

Include these files in the reviewer-ready repo:

- README.md — what it does, 60-second WSL quickstart, Windows Chrome
  instructions, exact test command, known limits, and links to the
  prompts and config.
- public/prompts/dialogue.mjs — the actual prompts used at runtime
  for capture, review, correction, recovery, and confirmation.
  Import this module in the app so the file reflects what users hear.
- public/config/speech.mjs — the actual non-secret speech settings
  imported by the app, including language and recognition mode.
- prompts/BUILD_PROMPT.md — save this instruction as the Claude Code
  build prompt. Keep it distinct from the app’s runtime prompts.
- docs/TESTING.md — checks actually run, synthetic demo inputs, and
  pending slots for my real microphone test and second-person trial.
- docs/DECISIONS.md — a short record of why we chose this problem and
  stack, what the research supports, and what remains unverified.
  Preserve RESEARCH.md. If it contains private notes, flag them for
  review before publishing.

VERIFY AND HAND OFF

Run automated checks for early confirmation, scoped correction without
changing other fields, ambiguous corrections, corrected report output,
re-confirmation after an edit, and reset. If browser testing is
available, exercise the typed UI through export. State which checks ran
and which require my microphone or a second person.

Give me a short scenario for the second-person test: describe a lost
item, hear the readback, correct a location, and export the report.
I will watch where they hesitate and record what they actually do.
Give me a short recording checklist covering audible input, audible
readback, the correction, and the final report. Leave an outline for
my own submission note covering audience and reason, what broke and
what I changed, tester feedback, one-week follow-up, and tools used.
Do not invent feedback, failures, a demo URL, or test results.

At handoff, point me to the exact files and functions I can explain or
modify live. Give me a short checklist for the two shareable links:
reviewer-accessible code/prompts/config and a video under five minutes
or a tested live link. I will use my verified personal GitHub terminal
for repo creation and pushing. Do not authenticate, push, deploy, change
repo visibility, or submit the form from this Claude Code session.
