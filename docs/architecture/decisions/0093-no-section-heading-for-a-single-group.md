# ADR-0093: A drawer with one group of fields has no section heading

- Status: Accepted.
- Date: 2026-12-23
- Narrows ADR-0013.

## Context

Add Identity Type held two fields under a "Basic Details" heading. With nothing to tell it apart
from, the heading only repeated the drawer's title.

## Decision

- `FormSection` is for two or more groups. A drawer or modal with one group puts its fields straight
  in the body.

## Consequences

- When a second group is added, both get a heading.

## Alternatives Considered

- *Always a heading, for consistency*: a line to read that says nothing.
