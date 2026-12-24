# ADR-0096: Shadows come from the scale, with one for content scrolled under a header

- Status: Accepted.
- Date: 2026-12-24

## Context

The top bar lifts off the page only while something is scrolled beneath it. It drew `md` at 75%
opacity by hand, and the Settings window did the same job with `sm`. Two other shadows, on the
sidebar's collapse button and on a dragged table column, were typed as raw values.

## Decision

- `elevation.scroll` (`shadow-scroll`) is the shadow under a pinned header, shown only while content
  sits beneath it. It is `md`, a quarter lighter. The top bar and the Settings window use it.
- Every other shadow uses the scale: `xs` to `xl`. The collapse button is `md`; a dragged column is
  `lg`, like other things that follow the pointer.
- A ring drawn with `box-shadow` is an outline, not a shadow, and may be written in place with color
  tokens.

## Consequences

- Changing a shadow in `tokens.ts` changes it everywhere.
- The Branding page's sample window keeps its own large shadow: it is an illustration, not UI.

## Alternatives Considered

- *Leave the top bar at `md` with opacity*: the next pinned header would have to copy the trick.
