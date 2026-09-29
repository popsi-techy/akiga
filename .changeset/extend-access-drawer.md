---
"@akiga/design-system-app": minor
---

Add an Extend access flow to My Assets. The per-row action menu and the bulk selection bar now open a two-step drawer instead of a placeholder toast: step 1 sets a new validity per item, step 2 shows a current → new summary and takes a justification (reusing the access-request justification templates) before submitting.

New validity is a per-row dropdown — Permanent, or Custom, where Custom opens a Set date / Set time popover (the Design System DatePicker + TimePicker) with its own Save, mirroring the access-request "Access period" pattern. The custom date is floored at the later of today and the current expiry, so the flow can never quietly shorten access, and the chosen wall-clock time is stored as UTC to match how `lib/datetime` reads it back. Step 1 also has a search box over the selection.

The step-1 table is a DataTable with row checkboxes; ticking rows raises DataTable's built-in selection strip with a bulk "Set validity" action (a bulk custom date is floored at the strictest selected row so it cannot shorten any of them), and each row has a delete to drop an item before submitting. It adapts its columns — entitlements show their parent application and a risk score, roles show risk, applications neither. Current validity renders as plain text (the "Access Until" register), not a chip. Built on the Design System Drawer, DataTable, DatePicker, TimePicker, Tooltip, Select, Input and RiskScoreChip. Footer buttons move between the two steps.
