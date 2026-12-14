# ADR-0080: "View Details" uses the ⓘ icon; the eye is for reveal and preview

- Status: Accepted.
- Date: 2026-12-14
- Records a convention already in force (ADR-0059).

## Context

Controls that open a record's details used an eye icon in some places and ⓘ in others.

## Decision

- Any control that opens a record's details (table actions, menu items, chips, canvas hints) uses
  `InfoOutlined`, labelled "View Details" (not "Open").
- `VisibilityOutlined` is only for show/hide toggles (password, client secret) and previewing a file
  or template.

## Consequences

- Pairs with ADR-0038 (ViewDetailsButton) and ADR-0048 (grey hover ⓘ vs blue click ⓘ).

## Alternatives Considered

- *Eye for details*: collides with reveal-secret toggles.
