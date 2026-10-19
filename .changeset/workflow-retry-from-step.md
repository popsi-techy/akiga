---
"@akiga/design-system-app": minor
---

Workflow execution history: retry resumes the same run from the failed block (same run ID, same workflow version, next attempt) instead of creating a new run that repeats every block. The table says where a run failed ("at Notification", "2 grants failed in Assign Entities") and no longer offers a blind Retry; the run drawer opens on the failed block; the one Retry lives in the failure note ("Retry From This Step" / "Retry Failed Grants") behind a confirmation that says what reruns and what does not. Failures a retry cannot fix (account already exists) point to linking the account instead. Run summary no longer overlaps.
