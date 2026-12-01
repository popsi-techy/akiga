# ADR-0039: Page content caps at 1600px, centered; canvases stay full width

- Status: Accepted.
- Date: 2026-12-01

## Context

The product frame filled whatever width was left after the navigation rail. On a 1080p or
1440p screen that read well; on a 2K or 4K monitor tables grew rows too long to scan, cards
stretched into thin bands, and the eye travelled the whole screen. Only the dashboard capped
itself (1200px), so pages also disagreed on width.

## Decision

1. Page content in the IGA frame caps at **1600px, centered**. On a wider screen the extra
   space becomes equal margins either side (as GitHub, Linear and Stripe do). Below that the
   gutter is the usual 32px, so nothing moves on today's screens.
2. One variable carries it: `--ds-page-gutter = max(2rem, (100vw − rail − 1600px) / 2)`, set by
   `AppFrame`. `<main>` pads by it (`ds-gutter-x`).
3. Full-bleed pieces reach the frame edges with `ds-bleed-x`:
   - **Canvases** (builders, the knowledge graph, the request flow board, the report, email and
     branding editors, side-panel workspaces) stop there and use the full width.
   - **Header strips** (detail pages, policy and workflow headers, the request wizard) add
     `ds-gutter-x` back: their rule and background run edge to edge while their content lines
     up with the page.
   - **Workspaces** with 20px or 24px strip insets use `ds-gutter-x-tight` / `ds-gutter-x-snug`,
     the same insets grown by the same margin.
4. Pages no longer set their own max width (the dashboard's 1200px cap is removed).

## Consequences

- A new page needs nothing to be capped. A new canvas uses `ds-bleed-x`; never `-mx-8`, which
  would only cancel the 32px gutter and leave a canvas boxed on a wide screen.
- The docs site has no `AppFrame`, so the utilities fall back to 32px there.

## Alternatives considered

- **Left-aligned content.** Rejected: beside a fixed rail it leaves one large empty band on the
  right, which reads as unfinished rather than as a margin.
- **A max-width wrapper inside `<main>`.** Rejected: full-bleed strips inside it would stop at
  1600px, so their rules would end mid-screen.
