---
"@akiga/design-system-app": minor
---

New FilterPopover: FilterDrawer, minimized. FilterDrawer's two panes are now an exported `FilterPanel` (the Filter By NavList rail, Reset All / Reset, search, selectable option table) with `drawer` and `compact` densities. FilterDrawer renders it full size; FilterPopover renders it compact, anchored under its FilterButton, with a Cancel / Apply Filter bar. Staged until Apply in both. It replaces the hand-built faceted popover shown as Filter V3 in the account Add Entitlements demo.
