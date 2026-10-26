---
"design-system": minor
---

DataTable: the first column (and the selection column before it) stays pinned while the table scrolls sideways, with a hairline and a soft shadow on its edge once something has scrolled under it. On by default; `stickyFirstColumn={false}` turns it off.

The first column only pins when there is at least 160px of scrolling room beside it; narrower, it scrolls with the rest. The page range ("1–1 of 1") no longer wraps.
