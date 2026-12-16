# Decisions

## Problem: Campus Lost Desk

A student who has just lost something has to turn a stressful, half-remembered moment into a
description a lost-and-found desk can match. Talking through it, then hearing it read back, is
a natural way to get specific details and catch mistakes.

**What the research supports:**
- Published campus lost-item forms ask for a small, consistent set of fields: item type, brand/colour, detailed description, location, date or time, and contact. Examples: University of Toronto St. George lost-item report (details, where you last had it, distinctive features) and Cal State LA's lost item report (item, date lost, brand, colours, location, description). The report fields here follow them. Contact and ID fields are left out on purpose. Cal State LA warns against submitting sensitive numbers.
- Both desks match reports against items handed in, and contact the student if something matches. A clear, specific description helps that step.

**What is not verified:**
- How *our* campus takes reports (desk, security office, form, email, or WhatsApp), and what it requires. The app therefore produces a report to **show or copy**, and never claims it was sent, received, or matched.
- How often students lose things, or how often items come back. No statistic is cited.
- Whether a better report changes recovery outcomes. Items that are never handed in can't be helped by any report.

## Stack: Chrome Web Speech + deterministic dialogue

- **Why:** no account, key, or cost. It runs as static files, so a reviewer can try it from a link. Keeping the readback and report deterministic means they always match the draft exactly, which an LLM-driven agent can't guarantee.
- **Trade-offs accepted:** Chrome-only recognition. Audio may go to Google's speech service. No barge-in. A pattern-based parser that handles a limited set of phrasings.
- **Click-to-speak instead of always listening:** it gives clear turn boundaries, the app never hears its own voice, and stale results are easy to reason about.
- **Fallback (documented, not built):** Deepgram Nova-3 streaming STT, with keyterm boosting for place names. It will only be added if the mic check shows repeatable Chrome failures and we decide the extra setup (account, token server) is worth it.
- **Not chosen:** a managed realtime voice agent. It costs money per session, needs a key server, and would put an LLM in charge of the readback.

## Scope decisions made during the build

- **Four fields only:** item, identifying detail, last seen, approximate time. No name, phone, or student ID, and runs of 6+ digits are removed.
- **"Change the colour…" is ambiguous on purpose:** colour can sit in the item ("black backpack") or the detail, so the app asks which field.
- **An item answer containing "with" is split into item + detail.** It saves a question. The readback lets the student fix a bad split.
- **Any edit after confirmation hides the report** until the student confirms again.
- **No mailto, WhatsApp, or contact fields**, even though RESEARCH.md §7 proposed them. The decision was to show, copy, or download only, because the campus channel is unknown.

## Review RESEARCH.md before publishing

RESEARCH.md is preserved unchanged. It has no personal data, but these parts conflict with the
build decisions or the rules for the submission. Decide whether to keep, annotate, or remove them:

1. **§2, "How common losses are":** quotes an unverified survey figure (marked unverified and "don't cite"). The submission rules say not to cite unverified statistics.
2. **§3, item 2:** says no form example lets you "correct one slot … without restarting". That is not established, and the rules say not to claim existing forms require a restart.
3. **§7.1 and §7.4–7.5:** describe typed contact fields, mailto, and WhatsApp actions. None of these were built.
4. **§5 interview record template:** still empty. Fill it in or mark it not done. Don't leave it implying an interview happened if it didn't.

Also check whether you want the Comsync brief's Google Docs link visible in
`prompts/BUILD_PROMPT.md` in a public repo.
