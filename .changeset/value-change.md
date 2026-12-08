---
"@akiga/design-system": minor
---

Adds `ValueChange` (ADR-0044): a value before and after, the old value muted, an arrow, the new
value at full strength; a missing side reads "Empty". `inline` or `stacked`.

`TextArea` gains `maxLength`: typing and pasting stop at the limit and a "n / max" count sits on the
right of the helper line. `Input` gains `helperEnd` for that slot, kept when an error shows.
