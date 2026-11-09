---
"@akiga/design-system-app": minor
---

New DismissButton atom: the one ✕ that removes an item or clears a selection.

Bare at rest, a round grey disc on hover and focus that is also its hit area (24px
sm, meeting WCAG 2.5.8; 32px md), and a required label naming what goes.
SelectionPanel's remove button and DataTable's Clear Selection now use it instead
of two hand-rolled ✕ buttons that differed in size, shape and hover.
QuickFilter's active-chip ✕ stays decoration and now darkens on chip hover.
