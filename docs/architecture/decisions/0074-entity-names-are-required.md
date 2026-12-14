# ADR-0074: The name field of an entity being created or edited is required

- Status: Accepted.
- Date: 2026-12-14
- Records a convention already in force (ADR-0059).

## Context

Create drawers allowed an empty policy or workflow name, and some name fields lacked the required mark.

## Decision

- Any name field for the entity being created or edited (policy, workflow, app, role, entitlement,
  report, rule, template, schedule, type) is `required` (red asterisk). The primary Create/Save/Next
  stays disabled while the name is blank, and the submit handler returns early on blank (the Enter key path).
- Exception: fields whose placeholder is the default used when empty (canvas node titles, "Group 1").

## Consequences

- Canonical: `docs/product/07-experience/interaction-patterns.md` → "Name fields are always required".

## Alternatives Considered

- *Validate on submit only*: lets a blank name reach the handler through Enter.
