---
"@akiga/design-system": minor
---

Adds `ViewDetailsButton` and `ChecklistMenu` / `ChecklistGroups`, and an optional `description`
on `Menu` items (ADR-0038).

`ViewDetailsButton` is the ⓘ that opens a row's details, in the `RowActions` look; `RowActions`
now renders it for its Info, and seven hand-built copies in three different looks are replaced.
`ChecklistGroups` is the grouped, lockable checkbox list that `TableColumnsMenu` now renders, and
`ChecklistMenu` puts it under any trigger, applied as each box is ticked — the dashboard's Cards
picker uses it. `Menu` items can carry a quieter second line, which the dashboard's Reset menu
uses ("Reset to Default — Restore the original layout").
