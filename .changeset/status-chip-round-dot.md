---
"@akiga/design-system-app": patch
---

`StatusChip`: the status dot is an SVG circle instead of a 6px rounded box, so it stays round
at fractional display scaling (e.g. 125%), where the box snapped to an oval depending on the
chip's position.
