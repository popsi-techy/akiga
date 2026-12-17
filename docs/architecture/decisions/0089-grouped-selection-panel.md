# ADR-0089: SelectionPanel groups what was picked

- **Status:** Accepted
- **Date:** 2026-12-16

## Context

Picking entitlements from several applications in one table gives a flat list of names that repeat across
applications ("Admin", "Viewer"). The reader needs to see what they asked for in each application and drop
one application whole. The table's own selection strip also repeated the panel's count and Clear All, and
pushed the rows down on the first pick.

## Decision

1. `SelectionPanel` takes `groups`. Each group shows its mark, name and count, collapses, and is removed
   whole through `onRemoveGroup`. Without `groups` it is unchanged.
2. An item can hold one `control` under its label, for a setting that belongs to that pick.
3. A line separates the count row from the groups, and one pick from the next (added 2026-12-17).
4. `DataTable` takes `selectionStrip={false}`, only where a SelectionPanel sits beside the table.
5. `DataTable` takes `rowSelectDisabledReason`: a row that belongs in the list but cannot be picked keeps
   its place, with the reason on its checkbox (added 2026-12-17).

Extended rather than added: a second "what you picked" component would drift from the first.

## Consequences

Existing drawers are unchanged and can adopt groups when their picks span parents.
