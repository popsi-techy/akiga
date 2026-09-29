---
"@akiga/design-system-app": minor
---

DataTable now ships the finalized selection strip. When a multi-select table has a selection it docks a strip above the header — "N selected", "Select all N / Clear all" (spanning every row the table was given, across pages), a clear ✕, and the bulk actions passed via `selectionToolbar` — as part of the same card. This replaces the old centred first-row banner, so no screen hand-rolls a "N selected" bar around a border-stripped table.

Migrated the three surfaces that were hand-rolling that bar to the built-in strip: the Extend access drawer (My Assets), the My Assets tables, and the access-certification review. The access-certification "Select all N" keeps its all-matching (not just current page) behaviour.
