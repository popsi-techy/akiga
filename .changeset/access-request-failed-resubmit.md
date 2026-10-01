---
"@akiga/design-system-app": minor
---

A finished access request can be resubmitted per item. Items that were rejected or failed to provision are resubmitted (not extended) from the read-only summary — a per-row **Resubmit request** link and bulk resubmit over the selection — opening the Extend access drawer in a resubmit variant (same drawer, with title/subtitle/submit-label/toast overrides). The Extend action is suppressed for those rows.

The end-user Access Requests table is scoped to the signed-in user's own requests, seeded across states: 1 draft, 1 completed, 1 expired, and 2 partially-failed. The reviewer queue is correspondingly scoped to everyone else's requests, so a reviewer never sees their own and the two surfaces no longer overlap.
