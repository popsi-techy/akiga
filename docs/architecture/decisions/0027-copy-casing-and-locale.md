# ADR-0027: Sentence case, American English, no contractions

- Status: Accepted — casing rule superseded by ADR-0028
- Date: 2026-10-19

## Context

An IAM-engineer walkthrough of the application flow found the product mixing three styles:
Title Case tabs beside sentence-case tabs ("Baseline Access" next to "Sync"), British and
American spellings side by side ("recognised", "licences", "authorize"), casual contractions
("they'll") and toasts with and without a closing period. Each inconsistency is small; together
they read as unfinished to an enterprise buyer.

## Decision

1. **Sentence case** for every UI string: titles, tabs, field labels, column headers, buttons,
   menu items, chips, toasts, empty states. Only the first word and proper nouns are capitalized:
   product and vendor names (IGA, SCIM, Google Workspace), acronyms, and the product term
   **Governance Team**. Tab names referred to in copy keep their own casing ("Go to Configure").
2. **American English**: color, gray, catalog, license, organization, center, canceled, behavior.
3. **No contractions** in product copy: "they will appear here", "does not exist".
4. **Toasts are full sentences** ending with a period (or "…" for work in progress), and name
   the thing acted on: "Marcus Lee added as an owner.", not "1 owner added".
5. Examples after "e.g." in placeholders are data and keep their own casing.

## Enforcement

`npm run check:copy` (scripts/check-copy.ts) checks product UI and the `label`/`title` fields of
`src/data`. Docs pages and code comments are out of scope. Record data that only looks like UI
text — job titles, team names — is allow-listed in the script.

## Consequences

- About 400 strings were converted in one pass; string comparisons against old labels were checked.
- Connection type labels follow the rule too ("Accounts fetch"); seeded API call names migrated.
