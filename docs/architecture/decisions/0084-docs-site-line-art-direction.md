# 84. The docs site's own look: line art, a centred column, ⌘K

- Status: Accepted
- Date: 2026-12-14

## Context and Problem Statement

The Design System docs site wore the product's shell: a 260px filled sidebar, a breadcrumb
top bar and pages stretched to 896px of boxed cards. It read like another admin screen, so
nothing on it said "this is where the rules live", and finding a component meant scrolling
a 100-item sidebar.

## Decision

The docs site (`app/(docs)`) gets its own frame, separate from the product shell:

- **Mark:** a one-stroke wireframe cube with a brand-orange dot on its top vertex (`DocsLogo`).
- **Line art:** thin isometric strokes in `currentColor`, coloured by token classes, no fills,
  brand orange as one accent per drawing (`components/docs/line-art.tsx`).
- **Frame:** a quiet top bar (mark, centred ⌘K / Ctrl K search over the whole navigation,
  three section links, a link to the product); a borderless side index on inner pages; content
  in a centred 760px column. The home page has no side index: a drawing, one line, three doors,
  then the whole index (Overview, Foundations, every component by group, Patterns) on one scroll.
- **Browse dialog:** a link on the home index opens a large dialog, not a new page: that section's
  list with a search on the left, the real docs page on the right, `?doc=` in the URL so it can be
  shared, and an Open as a Page button. ⌘-click still opens the page. The dialog sits just under
  the drawer layer so a demo drawer opened from a page shows on top.
- **Radius:** the search box and buttons use the control radius (ADR-0051), not pills.
- **Pages:** big tight titles (`text-display`, 500 weight), mono for metadata, hairlines
  instead of boxed cards. Previews sit on a faint isometric grid.
- **Colour:** product tokens only. Status colour appears only in `DoDont`, which can show the
  component itself above each list. A component's rules are listed with `Rules`, one line each
  with its ADR number.

The product shell, the product's own rules (ADR-0050..0058) and every DS component are unchanged.

## Consequences

- Restyling the shared primitives restyled all docs pages at once; no page content changed.
- Pages adopt `Rules` and visual `DoDont` examples one by one (TextAction is the first).
- `components/shell/Sidebar.tsx` and `Topbar.tsx` are no longer used by the docs layout.
