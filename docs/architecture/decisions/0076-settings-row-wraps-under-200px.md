# ADR-0076: A settings row stacks its control when the label would get under 200px

- Status: Accepted.
- Date: 2026-12-14
- Records a convention already in force (ADR-0059).

## Context

In a narrow column, a settings row squeezed its description into a one-word-wide column beside a wide select.

## Decision

- Label and control sit side by side only while the label column gets at least 200px. Below that the
  control wraps underneath; a field fills the row, a switch or button keeps its size.
- Built into DS `SettingsRow` / `SettingsNestedRow` (`useWrapped`); do not fix label widths to defeat it.

## Consequences

- Canonical: `docs/product/07-experience/visual-language.md` §6.2. Applies wherever SettingsRow is
  used, which ADR-0055 makes everywhere.

## Alternatives Considered

- *Fixed label width*: breaks in narrow panels.
