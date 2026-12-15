# ADR-0085: Every modal header leads with a mark

- **Status:** Accepted
- **Date:** 2026-12-15
- **Deciders:** Product / Design System
- **Tags:** design-system, overlays, modal

## Context

`Modal` took an optional `icon`, shown in a brand-tint tile before the title, the same tile every
`Drawer` shows. 14 of 41 modals left it out, so some confirmations opened with a bare title while
the drawer beside them led with a tile. The owner noticed it on the **Auto-Approve All Inbound
Changes?** confirmation and asked for it to become a rule.

## Decision

1. **Every modal header leads with a mark**, like a drawer:
   - `icon`: a generic MUI glyph in the brand-tint tile, for most modals; or
   - `leading`: a logo or an avatar without the tile, when the modal is about one object (an
     application, an entitlement, an email version).
2. **Enforced by the type.** `ModalProps` requires `icon` or `leading`. Only
   `closePlacement="floating"` (no header band, a centered hero) goes without.
3. **Pick the glyph for what the modal does**, not for the page it is on: a confirmation of an
   approval uses an approval glyph, a justification uses a note glyph.
4. A conditional header (a preview whose object can be missing) gives its fallback branch a mark
   too.

## Consequences

- Modals and drawers open the same way: mark, title, subtitle, rule.
- A new modal without a mark does not compile.
- The 14 modals without one were given one when this was decided.
