# ADR-0067: Empty cards and panels use the DS EmptyState

- Status: Accepted.
- Date: 2026-12-14
- Records a convention already in force (ADR-0059).

## Context

Empty cards showed a bare sentence, an empty chart or an empty table, each styled differently.

## Decision

- A card or panel with nothing to show renders `<EmptyState icon={…Outlined} title="…" />`: an
  outlined icon in a grey disc inside a hairline ring, centred, with a sentence written for that case.
  Optional `description` and `action`.
- The icon names what is missing (people, shield, history). Never draw an empty chart or table.

## Consequences

- Every empty state looks the same and says something specific.

## Alternatives Considered

- *A generic "No data"*: tells the reader nothing about why or what to do.
