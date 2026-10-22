---
"@akiga/design-system-app": minor
---

Reconciliation: every application resource row gains "Add Manually" beside "View All Last Syncs". It opens a drawer with two ways in — Fill a Form (one record; account and entitlement fields, a name for other types) or Upload a CSV (columns named, template download, rows counted) — and says up front what saving does: with provisioning on, IGA creates the resource in the application and records it; with provisioning off, it only records resources that already exist there. CSV uploads run through the tab's upload flow and join the history. The CSV drop zone is now one shared `CsvFilePicker`, also used by Import Entitlements via CSV.
