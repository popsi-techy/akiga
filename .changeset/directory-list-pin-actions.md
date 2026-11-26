---
"design-system": minor
---

`DirectoryListPage` pins the Actions column by default: when the last column's id is
`actions`, it is pinned on the right and the first column is not. Lists without an Actions
column still pin the first column. Pass `stickyFirstColumn` / `stickyLastColumn` to override.
