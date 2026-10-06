# ADR-0024: One pattern for input placeholders

- **Status:** Accepted
- **Date:** 2026-10-06
- **Deciders:** Product / Design System
- **Tags:** content, copy, forms, product-wide

## Context

Placeholders across the product followed no single shape. Some were a bare example
("e.g. Access Posture — Engineering"). Some were a sentence fragment ("What this report is for,
and who reads it."). Others were a lone noun. A bare example does not say what to do, and a
fragment gives no idea of the expected shape. Each form taught the user a different convention.

## Decision

Every text input, textarea and search field uses
**`<Verb> <what to enter> e.g. <a realistic example>`**, for instance
*Enter a unique name e.g. Quarterly Finance Report*.

- Start with an instruction verb (Enter, Describe, Search, Add, Paste).
- Follow with one realistic example from the IGA domain, introduced by `e.g.` with no comma
  before it.
- No trailing full stop, and one line.
- Selects use `Select <noun>` with no example.
- The placeholder never replaces the label or helper text.

The rule lives in `docs/product/08-content/copywriting-guidelines.md` → "Input placeholders".

## Consequences

- Users read the same instruction-then-example shape in every form.
- Existing placeholders are brought into line as screens are touched, or in a dedicated sweep.
  The report editor was updated in the same change.

## Alternatives considered

- **Example only ("e.g. …").** Shorter, but it does not say what the field wants.
- **Instruction only ("Enter a name").** It says what to do, but not what a good value looks like.
