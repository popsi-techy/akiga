# ADR-0077: A table's name column leads with a letter avatar, not a repeated icon

- Status: Accepted.
- Date: 2026-12-14
- Records a convention already in force (ADR-0059).

## Context

The Approval Policies table showed the same rule icon on every row: a mark that says nothing when
every row is the same kind.

## Decision

- In a table where all rows are one kind, the first column leads with `<Avatar name size="s" kind=…>`
  (one letter; ADR-0061 for shape).
- Mixed-type tables (applications, roles and entitlements together; audit events) may use per-type
  icons. Real per-row logos (AppIcon) are fine.

## Consequences

- Canonical: `docs/product/07-experience/visual-language.md` §8.1. The first column is also the
  row's link (ADR-0037).

## Alternatives Considered

- *Type icon on every row*: repeats one fact forty times.
