# ADR-0028: Title Case for names, sentence case for sentences

- Status: Accepted — supersedes the casing rule in ADR-0027 (its spelling, contraction and toast rules stand)
- Date: 2026-10-19

## Context

ADR-0027 moved every UI string to sentence case. In use, the owner preferred names of things —
tabs, buttons, headers — to read as names: "Baseline Access", not "Baseline access".

## Decision

1. **Title Case for names**: navigation, tabs, page / drawer / card / section titles, buttons,
   menu items, column headers, field labels, chips and statuses, empty-state titles, CTAs.
   Every word is capitalized except short connecting words in the middle — a, an, the, and, but,
   or, for, of, to, in, on, at, by, as, up, via, per, with, from, into, vs. Hyphenated words
   capitalize both parts ("Tenant-Level"). Acronyms and product names keep their own casing
   (SoD, OAuth, IGA, Google Workspace).
2. **Sentence case for sentences**: descriptions, help text, tooltips, placeholders, toasts,
   empty-state messages, inline statements ("No default baseline is set").
3. Unchanged from ADR-0027: American English, no contractions, toasts end with a period.

## Enforcement

`npm run check:copy` checks name-only contexts (column headers, confirm/add labels, CTAs,
empty-state titles, button labels) for Title Case, plus spelling, contractions and toasts.
