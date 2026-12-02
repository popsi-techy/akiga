# ADR-0041: A compact segmented control keeps its track, segments at label width from the left

- Status: Accepted. Amends ADR-0030 (the `compact` preset only).
- Date: 2026-12-02

## Context

ADR-0030 set three presets for `SegmentedControl`. `compact`, the one for drawers, panels and
palettes, spanned the full width with its segments sharing it equally. In a 560px drawer that
stretched two short words ("Schedule" / "Certifiers") into two 250px bars, which read as a page-wide
band rather than a small switch, and the owner had to ask for it to be left-aligned again and again.

## Decision

`compact` is small (`sm`); **the bordered track still spans the panel, and the segments inside sit at
their labels' width from the left** (`fullWidth: true`, `segments: 'start'`), the same layout as `view`
at the small size. `inline` is unchanged.

## Consequences

- Every `compact` control (Configuration Details drawer, the run-history panel, the SAMA page, the
  workflow builder palette) keeps its full-width track with its segments packed to the left.
- Product code still picks a preset and never sets `size` / `fullWidth` / `segments` by hand
  (`npm run check:segmented`).
