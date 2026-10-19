---
"@akiga/design-system-app": patch
---

Theme: `palette.action.selectedOpacity` back to 0.08 (was 1). MUI adds hover/focus opacity on top of it for selected rows, so 1 produced 1.04 / 1.12 and flooded the console with "value out of range [0, 1]" errors. Selected + focused MenuItem / ListItemButton rows and Autocomplete options now use the DS surface tokens (`surface.selected`, `surface.selectedHover`, `surface.hover`) explicitly instead of MUI's orange mix.
