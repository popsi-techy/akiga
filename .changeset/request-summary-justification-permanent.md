---
"@akiga/design-system-app": patch
---

Access request summary and Extend access refinements: the read-only request summary's Request Overview shows the **Justification** the requester wrote at submission (in place of Request Type, which already rides in the header chip), while each item row carries a **Review note** column with the reviewer's per-item decision reason (a new `decisionNote` on the item) — two distinct justifications, the requester's and the reviewer's. A null expiry now reads **Permanent** rather than "No expiry" everywhere it appears — the Extend access drawer's current/new validity and the My Assets Access Until column — matching the Tenure vocabulary. The per-row Extend access action is now a direct blue text link in both tables instead of a single-item kebab menu.
