# ADR-0030: Segmented controls are picked by job (`variant`), never by raw props

- Status: Accepted
- Date: 2026-10-22

## Context

A segmented control's look is three props that must agree — `size`, `fullWidth`, `segments`.
The Reconciliation, Correlation and Authorization views all used `lg` + `fullWidth` +
`segments="start"` for the switch above their tables; the sync changes drawer shipped a
`fullWidth` `fill` switch instead, and it took the owner to spot it. Three props remembered by
hand at every call site is how this keeps happening.

## Decision

`SegmentedControl` gains `variant`, one per job, and product code passes only that:

| Variant | Job | Look |
|---|---|---|
| `view` | switches what the list or table below it shows | `lg`, spans the row, segments at label width from the left |
| `compact` | a small switch in a narrow panel or palette | `sm`, spans the panel, segments share it equally |
| `inline` | sits among buttons in a header or toolbar | `md`, sized to its labels |

Set, the variant wins over `size` / `fullWidth` / `segments`. Those props stay for the DS docs.

## Enforcement

`npm run check:segmented` fails when a `<SegmentedControl>` in `src/app` or `src/components`
(docs excluded) has no `variant`, or sets `size`, `fullWidth` or `segments` by hand.
