# ADR-0097: Developer handoffs live in one folder

- Status: Accepted.
- Date: 2026-12-25

## Context

Handoff files were in four places: the repo root, `docs/features/`, `docs/architecture/` and
`docs/product/07-experience/`. A developer could not tell where to look, and a replaced handoff stayed
beside the current one.

## Decision

- Every developer handoff is in `docs/handoffs/`, named `<screen>-handoff.md`.
- A screen has one current handoff. When a new one replaces it, the old file is deleted; git keeps it.
- Rules stay in ADRs and product docs. A handoff describes one screen and links to them.

## Consequences

- The repo root holds only the entry points: the constitution, its wrappers, the README and the contributing guide.
- Links to a handoff's old location no longer work.
