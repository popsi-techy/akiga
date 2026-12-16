# ADR-0087: StatusSummary for where a record stands

- **Status:** Accepted
- **Date:** 2026-12-16

## Context

Detail drawers opened from a table (the Provisioning Task drawer first) put the record's status
in a Card, and later as plain InfoRows. Neither said "this is where it stands" before the
details: the chip sat in a header corner or as one row among seven. The owner's reference is a
heading with when it last changed, and the current status alone in a filled row.

## Decision

1. **`StatusSummary`** joins the Design System, built on `Section`: the panel-section heading
   (ADR-0052/0053, no mark, default "Status") with the last-changed time and a clock in its action
   slot, then one `bg-subtle` row: the label (default "Current Status") on the left, the
   `StatusChip` on the right.
2. An optional `note` caption under the label carries one supporting fact (e.g. "3 attempts").
3. What explains the status (a failure reason, a completion note, a progress line) goes in
   `children`, under the row, not in the row.
4. One per surface, and first. A status that is one field among many stays an `InfoRow` with a
   `StatusChip`.

## Consequences

- The Provisioning Task drawer uses `StatusSummary` above its boxed Details section.
- Other record drawers (requests, certification items) can move to it when touched.
