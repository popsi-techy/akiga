# ADR-0063: Card header icons are filled, never outlined

- Status: Accepted.
- Date: 2026-12-14
- Records a convention already in force (ADR-0059).

## Context

`CardHeaderIcon` draws its glyph at 15px. At that size an outlined icon is a one-pixel grey stroke
that reads as a smudge beside a 15px title. The Iconography foundation said "outlined only" while
Card needed filled, and three outlined card icons shipped before anyone noticed.

## Decision

- `<Card icon={…}>` takes a filled MUI icon (`Person`, `CheckCircle`, `History`), never an
  `Outlined`/`Outline` variant.
- Everywhere else, outlined stays the default. The Iconography foundation documents the exception.

## Consequences

- `npm run check:icons` fails any `<Card icon={<…Outlined` and names the filled replacement.
- Docs show the comparison as a hand-built picture, not a live counter-example (which would trip the gate).

## Alternatives Considered

- *Bump the glyph size*: breaks the header's alignment with the title.
