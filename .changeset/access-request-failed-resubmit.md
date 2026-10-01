---
"@akiga/design-system-app": minor
---

Access requests can now fail (incomplete information, reviewer timeout) and be resubmitted. A `failureReason` on the request drives a derived `failed` end-user status; its detail page shows the failure reason and a **Resubmit request** button that opens the Extend access drawer in a resubmit variant (same drawer, with title/subtitle/submit-label/toast overrides). Failed rows drop the per-row and bulk Extend actions since nothing was granted.

The end-user Access Requests table is now scoped to the signed-in user's own requests, seeded as one of each state: 1 draft, 1 completed, 1 expired, and 2 failed (one per reason). The reviewer queue is correspondingly scoped to everyone else's requests, so a reviewer never sees their own and the two surfaces no longer overlap.
