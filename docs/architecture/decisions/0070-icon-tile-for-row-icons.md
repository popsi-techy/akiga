# ADR-0070: A list row that leads with an icon uses IconTile

- Status: Accepted.
- Date: 2026-12-14
- Records a convention already in force (ADR-0059).

## Context

Rows that lead with an event or severity icon drew the square around it in several ways.

## Decision

- The leading icon square is `<IconTile icon={…Outlined} tone=… />`: 36px, 6px corner (the entity
  avatar radius), `brand` tint for ordinary rows, a status tone only when the row is about that state.
  Pass `label` when the icon carries meaning.
- Row layout: IconTile, title (`text-body-sm-strong`) over meta (caption, secondary), then a trailing
  chip or blue verb link. People and entities use Avatar, not IconTile.

## Consequences

- One tile for every icon-led row.

## Alternatives Considered

- *A bare icon*: loses the row's anchor and its tone.
