# ADR-0062: A detail list split into columns keeps its columns balanced

- Status: Accepted.
- Date: 2026-12-14
- Records a convention already in force (ADR-0059).

## Context

Metadata blocks split into two columns (report headers, detail panels) were left lopsided after
rows were added or removed, for example five rows beside three.

## Decision

- Split columns hold equal row counts. When the count is odd, the left column takes the extra row.
- Rebalance after every change to the rows, keeping logical pairs (who/when) together.

## Consequences

- Applies to every two-column InfoRow or `dl` split, in drawers and on pages.

## Alternatives Considered

- *Fill the left column first*: leaves a ragged right column that looks unfinished.
