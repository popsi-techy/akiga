# ADR-0059: Every design, copy and domain rule lives in the repo, indexed in one place

- Status: Accepted.
- Date: 2026-12-14
- Amends: AI_CONSTITUTION.md §7.

## Context

Rules for this product had collected in two places. The repo held the constitution, ADRs, registries
and product docs. The AI assistant's private memory on one machine held 44 more rule notes, 26 of
which cited no ADR. Those notes were loaded into every session on that machine and seen by nobody
else: not teammates, not another model, not the assistant on another computer. Rules drifted between
the two copies, and screens built without the memory broke rules nobody could find.

## Decision

- The repo is the only home for rules. A design or component convention is an ADR; terminology lives
  in `docs/product/08-content/terminology.md`; domain behaviour in
  `docs/product/05-business-rules/rules-reference.md`; product constraints in
  `docs/product/00-foundation/scope-and-assumptions.md`; navigation in
  `docs/product/03-information-architecture/navigation.md`.
- `docs/governance/design-rules.md` lists every rule in one line with a link to where it is decided.
  `CLAUDE.md` and the constitution (§7) send every session there before UI work.
- An assistant's memory holds working preferences and pointers only, never the text of a rule. A
  rule stated in conversation is written into the repo (ADR or the right doc) and the index.
- Where a rule can be checked mechanically, a `check:*` script enforces it.

## Consequences

- ADR-0060 to ADR-0083 record the conventions that existed only in memory. They describe rules
  already in force; none changes the product.
- The constitution gains a pointer in §7 (amendment by this ADR).
- Adding a rule now means: write it down (ADR or doc), add its index line, and, if possible, a check.

## Alternatives Considered

- *Keep memory as the source and copy into the repo occasionally*: the same drift with an extra step.
- *Put everything into the constitution*: it would grow into the catch-all it is meant to point away from.
