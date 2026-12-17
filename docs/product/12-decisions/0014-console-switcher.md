# PDR-0014: The top bar names the console and switches it

- **Status:** Accepted
- **Date:** 2026-12-17
- **Area:** Navigation

## Context

Feedback: users do not understand which dashboard they are in. Nothing in the top bar named the console, and
the way to switch was a grid icon with no label, the same icon the sidebar uses for Applications.

## Decision

1. **The console's name and icon sit in the top bar**, between notifications and the account, where the grid
   icon was. They stay when the sidebar is collapsed, and they are also the way to switch.
2. **The menu lists each console with one line on what it is for.** The current one is the shaded row, with no
   check mark.
3. **A reviewer or end-user page always shows its own console**, however it was reached. Leaving it returns to
   the console the user chose.
4. Email Template, UX Research and the Design System are tools of the prototype, so they sit under a line.
5. Every console's icon is grey, in the top bar and the menu. The name tells them apart, not a color (owner, 2026-12-17).

## Alternatives

- **Tabs in the top bar:** clearest, but takes the most room and is crowded beyond three or four consoles.
- **A strip of consoles beside the sidebar:** one click, but two dark strips and less width for every page.
- **A color per console, with a strip on the sidebar:** built and removed the same day; the strip read as a
  stray outline, and orange is the product's one main color.
- **At the start of the top bar, before the breadcrumb:** built first, then moved back to the right (owner,
  2026-12-17), so the breadcrumb leads the page.
- **What waits in each console, such as "60 Waiting":** built first, then removed (owner, 2026-12-17). The
  dashboards already show it.
- **The role inside the account menu's button:** it would mix who you are with where you are.

## Impact

`ConsoleSwitcher` in the top bar replaces the grid icon.
