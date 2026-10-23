# ADR-0031: A card's way out — "Show All (n)" for lists, the arrow for charts

- Status: Accepted. Refines the card-link rule (2026-10-07): a card's redirect sits on its header's right, never as a footer link.
- Date: 2026-10-23

## Context

Cards that open the full page behind them carried an arrow icon in the header, whatever they
showed. On a card that lists records (application resources, recent activity, owners), the
arrow hides the one thing a reader wants to know before clicking: how many more there are.
The list shows a slice, and an icon gives no hint of its size or of what the click opens.

## Decision

1. **List cards** use `CardLink` with `count`, which renders **Show All (n)** as a blue text
   link (`text.link`). `n` is the full size of the list, and the link opens that same list
   in full.
2. **Chart and summary cards** (a donut, a status reading, a sync summary) keep the **arrow**
   icon (`CardLink` without `count`), with the destination as its tooltip. A chart has no
   "all" to show, so the arrow only says "open the page behind this".
3. Both forms sit in the DS `Card` header's `action` slot, right-aligned, with a negative
   block margin so the header keeps its neighbours' height. Never a footer link under the
   last row.
4. `label` always names the destination. It is the arrow's tooltip and the accessible name
   of either form.

## Consequences

- `CardLink` moves into the Design System (`CardLink/CardLink.tsx`), taking `href`, `label`
  and an optional `count`. The private copy in `ApplicationOverviewTab` is removed.
- Application overview: Application Resources and Recent Activity read "Show All (n)".
  Application Resources now opens the Application Resources tab. Reconciliation, a summary,
  keeps the arrow.
- Other card-header arrows on list cards adopt `count` as their screens are touched. The
  legacy dashboard's filter-plus-arrow `CardActions` is the known remaining case.
- An in-place "Show all (n)" toggle inside a list (expanding rows without leaving the page)
  is a different control and is not affected.
