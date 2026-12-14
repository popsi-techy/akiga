# ADR-0052: Drawer and Modal bodies own the section rhythm; one `Section` primitive

- Status: Accepted.
- Date: 2026-12-14
- Builds on: ADR-0050 (spacing ladder), ADR-0053 (heading scale).

## Context

The Drawer and Modal bodies pad their content but put no gap between sections. Every screen
therefore wraps its content in its own `space-y-*`, and seven product files rebuild "heading +
content" as a local helper:

- `OutOfBandResolveDrawer` `Section`
- `ExecutionHistoryTab` `SectionHeading`
- review requests `DetailSection`
- `LevelDetailPanel` `Block`
- config-kit `ConfigSection`
- `AccountSettingsModal` `SettingsGroup`
- `OutOfBandEventDrawer` `section()`

No two of them match.

## Decision

1. **The body is the stack.** The Drawer and Modal bodies lay their direct children out as a column
   with a **16px** gap (ADR-0050). A screen passes its sections as children and adds no gap of its
   own. A body with a single child, such as a table or a custom layout, is unaffected.
   `disablePadding` bodies stay unstyled, as today.
2. **One `Section` primitive** in the design system:
   - a heading (drawer/modal level: `text-body-sm-strong`; page level: `text-h5`, per ADR-0053);
   - an optional right-aligned action;
   - an optional one-line description;
   - the content below it, with the heading gap from ADR-0053.

   It draws **no border by default** (ADR-0054). `<Section boxed>` puts the content in a bordered
   list container for rows or tables.
3. Local section helpers are not allowed in product folders. They are replaced by `Section`.

## Consequences

- Phase 3 adds `Section` and the body stack. Phase 5 deletes the seven local helpers and the
  hand-picked `space-y-*` wrappers.
- Screens whose body has several top-level children and no wrapper gain a 16px gap. Each one is
  checked in the browser when its area migrates.
- `check:layout` flags `function Section(`-style helpers and gap utilities on body children.

## Alternatives considered

- **A `DrawerBody` wrapper component.** It adds one more thing to remember. Putting the stack in
  the body itself makes the right thing the default.
- **Gap only through `Section`'s own margin.** Margins collapse unpredictably next to tables and
  banners, while a flex gap does not.
