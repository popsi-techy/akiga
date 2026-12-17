# ADR-0071: A control without button chrome is link blue, and a value is not a control

- Status: Accepted.
- Date: 2026-12-14
- Records a convention already in force (ADR-0059).

## Context

Text-only controls were drawn in brand orange in places. Orange is reserved for the one action the
reader should take next, and some orange spellings failed AA (3.60:1).

## Decision

- A text-only control uses `text-text-link` (#1565C0) with underline on hover; never `text-brand`.
  The DS form is `TextAction` (ADR-0034).
- A value is not a control: do not tint or underline the thing the reader came to read to make it
  clickable; put the affordance beside it.
- Wanting brand colour means a real `Button`, and the only one on the screen.
- Breadcrumbs are the exception (owner, 2026-12-17): parent pages use `text-text-secondary`, the current
  page `text-text-primary`. They show where the reader is first, and are links second.

## Consequences

- Recorded in `docs/product/07-experience/visual-language.md` §5.1a. `check:contrast` checks link
  text on canvas, surface and subtle; `check:layout` flags hand-rolled link buttons.

## Alternatives Considered

- *Brand-orange links*: spends the colour budget and leaves no single primary.
