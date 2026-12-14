# ADR-0083: Product features use deterministic logic, never AI

- Status: Accepted.
- Date: 2026-12-14
- Records a convention already in force (ADR-0059).

## Context

Suggestion features (for example approval-policy condition suggestions) were proposed using
natural-language parsing and model ranking.

## Decision

- Features are pure code: rules, templates, counts from data, fixed lists. No AI, LLM,
  natural-language parsing, "smart" generation or model ranking in the product.

## Consequences

- Recorded in `docs/product/00-foundation/scope-and-assumptions.md` as an out-of-scope item.

## Alternatives Considered

- *Model-ranked suggestions*: ruled out by the product owner.
