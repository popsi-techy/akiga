---
"@akiga/design-system-app": patch
---

Execution history now formats dates through lib/datetime (e.g. "Aug 4, 2026 · 11:40 AM") instead of a private "9 Aug 2026 · 06:02" formatter, matching the rest of the product. Adds a centralized `formatTime` helper to lib/datetime for the step timeline; the actions column also shows a View-details icon button.
