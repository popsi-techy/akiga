---
"@akiga/design-system-app": minor
---

Product copy pass (ADR-0027): sentence case for every UI string, American English, no contractions, toasts as full sentences; new `check:copy` gate. Application flow: "Events" → "Connections"; connection labels in sentence case with one name across sync history; "Not added" for an empty connection; the API call card and header agree on "Pending"; sync preview uses the Correlation tab's buckets (Linked / Needs review / No match) and says when no rule exists; never-synced resources show "—"; Sync now / Assign policy / Set baseline labels match what they open; Baseline points to the missing Entitlements fetch API call; owner picker shows department and job title (active identities only) and searches extra columns; onboarding titles use the template name. EmptyState `md` now has an h5 heading, and the application tabs use it instead of hand-rolled empty states.
