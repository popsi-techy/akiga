---
"@akiga/design-system-app": minor
---

SegmentedControl gains `variant` — `view` (above a list or table: large, spans the row, segments at label width), `compact` (narrow panel or palette: small, equal segments) and `inline` (among header buttons: medium, sized to labels). ADR-0030: product code picks the variant and never sets `size` / `fullWidth` / `segments`; `npm run check:segmented` gates it. All seven product uses moved to variants; the sync changes drawer's All / Added / Removed now uses `view`, like the Reconciliation views above it.
