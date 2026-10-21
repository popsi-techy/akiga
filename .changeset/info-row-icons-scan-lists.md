---
"@akiga/design-system-app": patch
---

InfoRowGroup gains `icons` (default `true`). ADR-0029: icons are for scan lists (detail pages, overview cards, modals, wide drawers); compact panels (≤400px side rails and peeks) set `icons={false}` for the whole group. The workflow run summary and block side panels drop their icons and narrow to 360px; the run drawer is 1240px (360 + 520 canvas + 360).
