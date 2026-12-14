# ADR-0075: Bulk selection uses DataTable's built-in strip

- Status: Accepted.
- Date: 2026-12-14
- Records a convention already in force (ADR-0059).

## Context

Bulk selection had been built as a floating SelectionDock and as hand-rolled "N selected" bars
around border-stripped tables. Two implementations drift.

## Decision

- A selectable table passes `selectable`, `selectedIds`/`onSelectionChange` and
  `selectionToolbar={…}` to `DataTable`, which renders the strip above the table: count, "Select all
  N / Clear all" across pages, clear, and the actions.
- Never a hand-built bar around a DataTable, and never `SelectionDock` for in-table selection
  (ADR-0016's dock stays for non-table selection).

## Consequences

- Every table gets the same selection UI for free.

## Alternatives Considered

- *Floating dock*: detached from the rows it acts on.
