# ADR-0069: A heading states its count in brackets in the heading text

- Status: Accepted.
- Date: 2026-12-14
- Records a convention already in force (ADR-0059).

## Context

Headings showed counts as a separate number flush right, a pill or a badge, each differently.

## Decision

- A heading that states how many items it holds writes "Heading (n)" in the same text node:
  "API Calls (1)". No separate count span, pill, badge or right-aligned number. Tabs follow the same form.

## Consequences

- Canonical copy rule: `docs/product/08-content/copywriting-guidelines.md` → Numbers.

## Alternatives Considered

- *A count badge*: one more element competing with the heading.
