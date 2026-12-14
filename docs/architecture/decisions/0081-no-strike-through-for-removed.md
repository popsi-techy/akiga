# ADR-0081: Removed or inactive items are muted with a status, never struck through

- Status: Accepted.
- Date: 2026-12-14
- Records a convention already in force (ADR-0059).

## Context

A removed name was shown with a line through it. The strike makes the name harder to read and the
state is still not named.

## Decision

- Show a removed or inactive item in muted text with a StatusChip naming the state. Never `line-through`.

## Consequences

- Complements `docs/product/07-experience/visual-language.md` (calm hierarchy, status on status objects).

## Alternatives Considered

- *Strike-through*: damages legibility and leaves the state unnamed.
