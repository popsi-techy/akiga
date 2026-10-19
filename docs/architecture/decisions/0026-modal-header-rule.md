# ADR-0026: Every modal header closes with a rule

- **Status:** Accepted
- **Date:** 2026-10-16
- **Deciders:** Product / Design System
- **Tags:** design-system, overlays, modal

## Context

`Modal` drew a hairline under its header only when the panel had a fixed `height` or a caller
passed `divided`. A content-sized modal had no separator, so its title ran straight into the
body. The owner noticed it on the workflow **Run details** modal, where the body scrolls and the
sections slid up into the title with no edge, and asked for it to become a rule.

Two modals had already opted in (`divided`) for the same reason, so the opt-in was being
rediscovered screen by screen. `Drawer` has always closed its header with a rule.

## Decision

1. **The `Modal` header always closes with a 1px `border.default` rule**, with 16px padding
   above and below the title block, in every modal: short or tall, content-sized or filled.
2. **`divided` is deprecated.** It stays on `ModalProps` so callers compile, does nothing, and
   is removed from call sites when they are touched.
3. **`closePlacement="floating"`** (no header band) is unchanged: there is no header to rule.

## Consequences

- Every modal reads the same way as a drawer: what it is, a rule, then what is in it.
- A scrolling body passes under a clean edge, and the footer's rule has a partner.
- Short modals gain 12px of height (header bottom padding goes from 4px to 16px).
