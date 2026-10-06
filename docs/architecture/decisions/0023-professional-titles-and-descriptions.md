# ADR-0023: Professional governance vocabulary for titles and descriptions

- **Status:** Accepted
- **Date:** 2026-10-06
- **Deciders:** Product / Design System
- **Tags:** content, copy, product-wide

## Context

Custom reports had grown conversational names: report sections called "Who Looks After Each
App", "How People Got Their Access", "Roles With No Members"; form sections called "What this
report is" and "What it covers"; charts called "Waiting on Each Reviewer". Each was readable on
its own, but together they made an enterprise governance product sound casual. Buyers and
auditors read these screens as evidence, and the copywriting guidelines already say the voice is
"clear, calm, professional". They said nothing about naming, though, so the casual style spread.

## Decision

1. Every title on screen (page, section, card, form section, tab, chart) is a **noun phrase in
   standard IGA vocabulary**, never a question or a conversational sentence.
2. Established terms beat paraphrases: provisioning, birthright, entitlement, certification,
   orphan account, separation of duties, decommissioning.
3. Descriptions and subtitles are one sentence in the third person that says what the block
   contains and why it matters, using the title's terms. Sibling descriptions are the same length.
4. Case: form-section and card headings are sentence case. Report and document section titles
   and chart titles are Title Case.
5. The rule lives in `docs/product/08-content/copywriting-guidelines.md` → "Titles, headings &
   descriptions". The Custom reports module was brought into line in the same change.

## Consequences

- Names read consistently with the rest of the governance market and with audit language.
- Existing screens elsewhere may still carry conversational titles; they are brought into line
  as they are touched, or in a dedicated sweep.
- Only labels changed. Section ids and stored reports are unaffected.

## Alternatives considered

- **Keep plain-English names for approachability.** Rejected: the product's readers are
  governance professionals, and plain paraphrases hide the terms they search and audit by.
- **Fix the report module only, without a rule.** Rejected: the casual style would come back in
  the next feature.
