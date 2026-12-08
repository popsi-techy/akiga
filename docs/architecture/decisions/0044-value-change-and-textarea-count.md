# ADR-0044: ValueChange for a before and after, and a character count on TextArea

- Status: Accepted.
- Date: 2026-12-07

## Context

Out-of-Band Detection asks a reviewer to accept or revert changes made directly in an application:
an attribute edited, an account created or disabled, access granted or removed. Each decision needs
the value before and after in view. The product had one before → after pair, drawn by hand in
`ExtendAccessDrawer` (the old end date muted, the new one prominent), and nothing shared.

Every justification field (certification decisions, SoD resolution, delegation) caps its text at
5,000 characters by slicing the value on change. Nothing tells the reader there is a limit, so a long
paste is cut short without a word.

## Decision

1. **`ValueChange`** joins the Design System. The old value in `text-secondary`, an `ArrowForward`
   in `icon-subtle`, the new value in `text-primary`, so the eye lands on the current value. A
   missing side reads an empty label ("Empty" by default) in `text-tertiary` instead of a blank.
   Screen readers hear "From … to …". `inline` by default; `stacked` for values long enough to wrap.
   No red or green: whether a change is acceptable is the reviewer's decision, not the display's.
2. **`TextArea` gains `maxLength`**: the native limit (so typing and pasting stop there) and a
   "n / max" count on the right of the helper line. To keep the count when an error replaces the
   helper text, `Input` gains `helperEnd`, a right-aligned slot on the helper line.

## Consequences

- Out-of-Band Detection's What Changed uses `ValueChange`; `ExtendAccessDrawer` can move to it when
  next touched.
- Justification fields can replace `slice(0, JUSTIFICATION_MAX)` with `maxLength` as they are next
  touched.
