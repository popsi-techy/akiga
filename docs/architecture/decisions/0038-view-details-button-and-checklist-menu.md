# ADR-0038: One View Details button, one checklist menu, and a described menu item

- Status: Accepted.
- Date: 2026-12-01

## Context

A components audit found three pieces of UI hand-built in product code:

1. The ⓘ that opens a row's details existed in seven copies, in three looks (a tertiary
   Button, a plain icon with a brand hover, a plain icon with a darker hover). One table's
   ⓘ hovered differently from the next. `RowActions` had the right look, but it always
   brings Remove with it, so a details-only row could not use it.
2. The dashboard's Customize built its own popover of grouped checkboxes for showing and
   hiding cards. That is the same control as the table's Customize Columns
   (`TableColumnsMenu`), with different padding and headings.
3. The dashboard's Reset built its own menu, because the DS `Menu` could not show a second
   line under an item ("Reset to Default — Restore the original layout").

## Decision

1. **`ViewDetailsButton`** joins the Design System: the ⓘ alone, in the `RowActions` look
   (`icon.subtle` at rest, a hover wash and brand ink, a focus ring), with a tooltip and an
   `aria-label` naming the row. Its click never reaches the row. `RowActions` renders it for
   its own Info.
2. **`ChecklistGroups`** (the grouped, lockable checkbox list) and **`ChecklistMenu`** (that
   list in a panel under a trigger, applied as each box is ticked) join the Design System.
   `TableColumnsMenu` renders `ChecklistGroups`, so Customize Columns and the dashboard's
   Cards share one list. The columns menu still stages until Apply; the checklist menu
   applies at once, which suits a show/hide that is itself instantly visible.
3. **`Menu` items take an optional `description`**: a quieter second line under the label.

## Consequences

- The seven hand-built ⓘ buttons use `ViewDetailsButton`.
- The dashboard's Cards and Reset use `ChecklistMenu` and `Menu`.
- `TableColumnsMenu` now shows a hairline between its groups, as `ChecklistGroups` does.
- `registries/components.json` lists `ViewDetailsButton` and `ChecklistMenu`.

## Alternatives considered

- **Make `RowActions` Remove optional.** Rejected: `RowActions` is defined as the
  see-or-remove pair, and a details-only ⓘ is used outside tables as well (side lists, peeks).
- **Reuse `TableColumnsMenu` for the dashboard.** Rejected: it says "Columns", stages until
  Apply, and offers Reset to defaults; the dashboard has its own Reset for the whole layout.
