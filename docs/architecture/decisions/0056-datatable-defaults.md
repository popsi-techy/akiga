# ADR-0056: DataTable defaults: first column not pinned, fixed layout kept, no row clicks

- Status: Accepted.
- Date: 2026-12-14
- Builds on: ADR-0037 (the first column opens the row), the table-layout rule (fixed + widths), and
  the footer rule.

## Context

The audit counted 100 DataTables:

- **94 pin their first column.** `stickyFirstColumn` defaults to `true`, so every table that
  scrolls sideways freezes its name column, even where that was never decided. The owner flagged
  the frozen first columns as inconsistent.
- **18 pass `layout="auto"` explicitly.** `layout` already defaults to `"fixed"`; auto layout overflows and cannot truncate.
- **37 still pass `onRowClick`.** ADR-0037 says rows are not clickable.

## Decision

1. **`stickyFirstColumn` defaults to `false`.** Pinning is opted into per table, and only on wide
   data tables where sideways scrolling is the normal way to read them (report registers, matrices,
   tables with more than about 8 columns). The Actions column keeps pinning on the right by default.
2. **`layout` stays `"fixed"` by default** (already the case). Every column gets a width, except the one flexible column.
3. **`onRowClick` is deprecated.** The first column is the link (ADR-0037). The prop stays for
   migration and is marked `@deprecated` (struck through in the editor). It logs no runtime
   warning, which would fill the console with 37 repeats before migration.
4. The footer rule is unchanged: `paginated={false}` is only for the report preview.

## Consequences

- Tables stop freezing their first column unless they ask to. Report and matrix tables add
  `stickyFirstColumn` explicitly.
- The 18 explicit auto-layout tables get widths and drop `layout="auto"` in phase 5, area by area.
- The 37 `onRowClick` tables migrate to a first-column link.
- `check:layout` flags `onRowClick` and an explicit `layout="auto"`.

## Alternatives considered

- **Keep pinning on by default and opt tables out.** The audit shows opt-outs do not happen: only
  6 of 100 tables opted out.
- **Remove pinning entirely.** Wide report tables genuinely need it.
