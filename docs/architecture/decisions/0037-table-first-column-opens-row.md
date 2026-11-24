# ADR-0037: A table row opens from its first column, not from the whole row

- Status: Accepted
- Date: 2026-11-24

## Context

Every list opened a record when its row was clicked anywhere. That made the row one large click
target that competed with everything inside it: hover actions (CellActions), chips with
tooltips, links to other records. It also left nothing on screen saying the row could be opened
at all, beyond a pointer cursor that appears only after the pointer has arrived.

## Decision

1. A `DataTable` with `onRowClick` no longer makes the row clickable. The row keeps its hover
   tint but has no click handler and no pointer cursor.
2. **The first data column is the link.** Its content is wrapped in a `role="link"` target that
   is focusable and opens with Enter.
3. **Hovering anywhere on the row underlines that first column's main text** (the name line,
   any `-strong` or `-medium` type style), so the reader sees what will open the row. A
   secondary line under it, such as an email, stays plain. Keyboard focus underlines it too.
4. A control inside the first cell keeps its own click.

## Consequences

- One change in `DataTable` (and `.ds-row-link` in `globals.css`) applies to every list that
  passes `onRowClick` or opens rows through `DirectoryListPage`.
- Clicking elsewhere on a row does nothing. A list that needs a second way in uses the Actions
  column (View Details).
