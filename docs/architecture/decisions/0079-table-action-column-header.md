# ADR-0079: Every table column has a header; action columns are "Actions"

- Status: Accepted.
- Date: 2026-12-14
- Records a convention already in force (ADR-0059).

## Context

Columns of row menus and buttons had blank headers, which read as a layout mistake and give screen
readers nothing.

## Decision

- No blank headers. A column of menus, buttons or icon actions is headed "Actions", right-aligned
  with its controls, at least 88px wide.
- A second action-like column is named for what it does ("Connection"), not a second "Actions".

## Consequences

- `grep -rn "header: ''"` should return nothing.

## Alternatives Considered

- *Blank header*: looks unfinished and is unlabelled for assistive tech.
