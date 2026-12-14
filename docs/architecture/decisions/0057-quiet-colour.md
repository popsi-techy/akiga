# ADR-0057: Colour carries meaning only; everything else is neutral

- Status: Accepted.
- Date: 2026-12-14
- Extends: ADR-0022 (chip dot only on lifecycle statuses), the link-colour rule, the
  no-hand-rolled-status rule.

## Context

A calm interface uses colour sparingly, so that colour always means something. The audit found:

- 76 uses of `text-danger|success|warning` across 46 files, several of them hand-rolled status
  labels;
- coloured chips used for classifications;
- hard-coded hex colours in four non-branding files.

Each extra colour competes with the one thing on the screen that needs attention.

## Decision

- **Orange (brand)** is for the primary action and selection only.
- **Blue (`text.link`)** is for text-only controls (existing rule).
- **Status colour** (danger, warning, success, info) is allowed in exactly three places:
  - a `StatusChip` for a lifecycle status;
  - a validation or error message;
  - a `NoticeList` / `InfoBanner` that asks for action.
- **Neutral** is used for everything else: classifications, types, counts and metadata
  (ADR-0022, ADR-0040).
- No coloured text is used as a status label. Use `StatusChip`.
- No hex colours outside the token files and the Branding settings preview.

## Consequences

- Phase 5 reviews the 76 coloured-text uses. Validation messages stay; the rest become a
  `StatusChip` or go neutral.
- Hex colours in `AccountSettingsModal`, `ProductSidebar`, `NextStepsCard` and
  `ComplianceFrameworkWorkspace` move to tokens.
- `check:layout` flags `text-danger|success|warning` outside the allowed components (with a
  baseline for existing uses).

## Alternatives considered

- **A colour budget per screen.** This is hard to check mechanically. Limiting colour by where it
  appears is checkable.
