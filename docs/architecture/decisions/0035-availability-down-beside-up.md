# ADR-0035: Availability — a status inventory, not a callout

- Status: Accepted
- Date: 2026-11-03
- Supersedes the tinted Notion callout and the two-pane split recorded earlier.

## Context

A platform notice used to put impact in one tinted banner: a headline and a
paragraph that mixed the services that were down with the ones that still
worked. That reads for a single failure. Two or three services turn the
paragraph into a hunt.

A two-column board (down on the left, up on the right) read as a comparison
table. A yellow Notion callout with stacked labels was quieter, but it still
painted a mood on the room instead of a state on each service.

## Decision

1. `Availability` is a Linear-style inventory: a hairline panel on `bg-subtle`,
   a headline, a lede (`note`), then one stacked list.
2. Each name carries a 6px state light — the same circle `StatusChip` uses.
   Down uses `status.danger.mark`; up uses `status.success.mark`. Warning
   yellow is 1.53:1 on surface and cannot be a state light (ADR-0022: a dot
   means the state the thing is in right now, and it must hold 3:1).
3. Group labels stay as quiet captions so status is not colour alone. The
   lists are never two columns and never two washes.
4. `tone` stays on the API for callers. It no longer paints the panel.

## Consequences

- `Availability` is in the Design System, the registry, and the docs.
- Platform notices that name services consume it.
- A notice with no service split keeps the short tinted line.
