---
"@akiga/design-system-app": minor
---

ScrollbarOverlay: every scroll region has a scrollbar again (ADR-0091). Pointing at a region shows a thin bar at its edge; pointing at the bar widens it into a full one with a track and arrows. Drag it, click the track for a page, or hold an arrow. It floats over the region, so content never shifts. It covers pages, tables (sideways too), drawers, modals, menus, dropdown lists and canvas panels, through the `.ds-scroll` class they already carry.
