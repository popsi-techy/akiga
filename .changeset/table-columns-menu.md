---
"design-system": minor
---

Add `TableColumnsMenu`: the columns icon button with a dropdown anchored to it, for a table's
actions-column header. Staged: checks and Reset (top, back to the default columns) change nothing until Apply
(bottom, beside Cancel). Search past eight options, grouped options, and locked "Always shown"
columns. `TableColumnsButton` gains `active` and passes the click event. Internal
Identities uses the menu in place of `TableColumnsDrawer`, which remains available.
