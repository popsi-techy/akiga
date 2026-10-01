---
"@akiga/design-system-app": patch
---

Access request items now carry a per-item `outcome`, so a completed request can mix results — some items approved, others rejected. The request summary shows each item's own status chip, and a rejected item's row action is **Resubmit request** (opening the resubmit drawer scoped to that item) rather than **Extend access**. Bulk selection honours the same split: the selection strip shows **Extend access (n)** for the approved rows and **Resubmit request (n)** for the rejected rows, each acting only on its subset — so bulk extend is suppressed for rejected items. When a completed request has any rejected items, a warning note at the top summarises "n of y … rejected" with a one-tap action to resubmit them all. Seeded AR-010 with one approved and one rejected item (each with a reviewer decision note) for context; `SEED_VERSION` bumped to 8.
