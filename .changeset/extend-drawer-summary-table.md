---
"@akiga/design-system-app": patch
---

The Extend access drawer's step-2 "Extension summary" is now the same DataTable as step 1 (Entitlement with its info-icon hover card, Application, Current validity, New validity) rather than a bespoke before→after list — read-only, so no checkboxes and no remove column, and New validity shows the resolved value. It has its own search box with an "Edit" button inline (which returns to step 1 to change validities), and the table is fillHeight and paginated like step 1. The name/application/current-validity columns are shared between the two steps so they can't drift.
