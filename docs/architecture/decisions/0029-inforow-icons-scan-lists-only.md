# ADR-0029: InfoRow icons are for scan lists, not compact panels

- Status: Accepted — refines the InfoRow icon rule (icons from the shared `infoIcon` vocabulary)
- Date: 2026-10-21

## Context

Every InfoRow group carried a leading icon column. On detail pages and overview cards that
column earns its place: the eye runs down it to find "Owners" or "Risk" without reading every
label. In the workflow run views, though, the run summary and the selected-block panel are
narrow side rails with three or four rows that are read top to bottom. There the icon column
added ~28px per row, forced the panels to 400px to keep values (an email, a date and time)
beside their labels, and helped nobody find anything.

## Decision

1. **Icons on — scan lists**: detail pages, overview cards, modals and wide drawers, where a
   group is long enough to be scanned rather than read.
2. **Icons off — compact panels**: side rails and peek panels about 400px wide or less, with a
   handful of rows read in order. Turn them off with `InfoRowGroup icons={false}`.
3. **Whole group, never row by row.** A group either has the icon column or it does not; a
   missing icon on one row breaks the column for every row around it.
4. When icons are on, they still come from the shared `infoIcon` vocabulary, never picked per
   call site.

## Consequences

- `InfoRowGroup` gains `icons` (default `true`), so call sites keep passing their `infoIcon`
  and one group-level switch decides — the same block detail renders with icons in the run
  overview modal and without them in the block side panel.
- The workflow run side panels drop to 360px (drawer 1240px: 360 + 520 canvas + 360).
