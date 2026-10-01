---
"@akiga/design-system-app": minor
---

A completed or expired access request now opens a read-only summary instead of reopening the three-step request wizard. The new `RequestSummaryView` (built on `DetailShell`) shows the request reference, status chip and description, a Request Overview card (Requested for, Request type, Created at, Last modified), and a "Requested {type}s" tab with a fillHeight, paginated, searchable table of each item's application, item type, outcome (Approved / Expired / Rejected) and tenure. The table supports row checkboxes with a bulk Extend access action and a per-row Extend access action, both opening the shared Extend access drawer over the selected items. Drafts still open the wizard; pending and rejected requests are unchanged.
