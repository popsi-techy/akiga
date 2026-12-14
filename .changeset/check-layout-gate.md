---
"@akiga/design-system-app": patch
---

New `check:layout` gate (ADR-0058). It flags product code that rebuilds layout by hand: drawer body stacks, local section helpers, link-styled buttons, hand-built ⓘ triggers, row clicks, auto table layout, bordered panels, settings rows, off-scale headings, coloured status text and hex colours. Existing hits are kept in a baseline that can only shrink. It runs in `prebuild` and `npm run verify`.
