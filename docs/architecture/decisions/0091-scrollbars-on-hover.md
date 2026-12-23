# ADR-0091: Scrollbars show on hover and float over the content

- **Status:** Accepted
- **Date:** 2026-12-23
- **Supersedes:** the "never paint a scrollbar" rule in `AI_CONSTITUTION.md` §7.2

## Context

Every scroll region hid its scrollbar. That kept the screens calm, but it left two groups without a way in:
someone using a mouse without a wheel had nothing to drag, and nobody could see that a region held more. A
native bar fixes both but takes width from the content and is always there.

## Decision

1. `ScrollbarOverlay`, mounted once in the root layout, draws the scrollbar for every region.
2. Nothing shows at rest. A 3px bar shows while the pointer is in a region that scrolls. When the pointer
   reaches the edge it widens to a 6px handle in a 10px track with an arrow at each end.
3. It floats over the region. Showing it never moves content. A page body that fills the page to its gutter has
   its bar in the gutter.
4. Regions opt in with `.ds-scroll`, as before. MUI menus and option lists are covered by their own classes.
5. Handles are neutral. A dark surface sets `data-scrollbar="inverse"`.

## Consequences

- New regions need only `.ds-scroll`. A new kind of region that cannot carry it is added in two places: the
  hidden-bar list in `globals.css` and `REGIONS` in `ScrollbarOverlay.tsx`.
- Touch keeps the device's own behaviour. The bar never answers to a finger.
- The bar is `aria-hidden`. Keyboard scrolling is native and shows it while it moves.
- `TextArea` keeps its own thin scrollbar.
