---
"@akiga/design-system-app": minor
---

Design System consistency, phase 3 (ADR-0050 to ADR-0057):

- **New components:**
  - `Section`: a heading with a fixed gap to its content, no border unless boxed.
  - `InfoTip` and `HoverCard`: the grey ⓘ and its details card.
  - `PathTrail`, `CountToggle` and `Legend`.
  - `defineStatusChip` for status maps.
- **Drawer and Modal:** their bodies now space sections 16px apart.
- **Framed Card:** the inner panel's corner is now concentric (8px).
- **DataTable:** the first column no longer freezes unless a table asks for it.
- **Product code moved onto the shared parts:**
  - the five directory hover tips and the SoD access tip;
  - the four local hint icons;
  - the StatTile and SetupProgress ⓘ;
  - the inheritance path;
  - the graph count toggles and legend;
  - the out-of-band status chip.
