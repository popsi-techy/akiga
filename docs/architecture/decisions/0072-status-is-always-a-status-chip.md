# ADR-0072: A status is always a StatusChip, never hand-built

- Status: Accepted.
- Date: 2026-12-14
- Records a convention already in force (ADR-0059).

## Context

A revocation outcome was built as a check icon plus green text: a new look for a status the DS
already draws. One-off status styling is the drift the Design System exists to prevent.

## Decision

- Any status, state or outcome word shown with colour is a DS `StatusChip` (dot only on lifecycle
  statuses, ADR-0022). Never an icon plus coloured caption, never a custom pill.
- Before writing new visual markup, search `design-system/components` for the atom. A new look goes
  into the DS first (docs, registry, changeset).

## Consequences

- `check:layout` (`status-text`) flags coloured status text (ADR-0057).

## Alternatives Considered

- *Inline styling for a one-off*: is how drift starts.
