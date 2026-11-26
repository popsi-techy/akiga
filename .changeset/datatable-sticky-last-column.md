---
"@akiga/design-system-app": patch
---

DataTable: new `stickyLastColumn` prop pins the last column on the right while the table scrolls sideways, with the same hairline and soft shadow as the pinned first column, on its left edge, while columns are still hidden under it. Internal Identities uses it for the Actions column instead of pinning the name column.