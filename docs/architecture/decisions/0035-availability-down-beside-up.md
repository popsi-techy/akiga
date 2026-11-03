# ADR-0035: Availability — what is down, then what still works

- Status: Accepted
- Date: 2026-11-03
- Supersedes the two-pane split recorded in the first draft of this ADR.

## Context

A platform notice used to put impact in one tinted banner: a headline and a
paragraph that mixed the services that were down with the ones that still
worked. That reads for a single failure. Two or three services turn the
paragraph into a hunt.

A two-column board (down on the left, up on the right, each on its own wash)
read as a comparison table. A definition-list of labels and comma-separated
names under the banner was clearer, but still a table.

## Decision

1. `Availability` is one callout: a mark, a headline, then two short lists
   stacked in reading order — **Does not work**, then **Works**. Names sit on
   their own line.
2. The whole block takes one tone. The lists are not coloured against each
   other.
3. A notice that names services uses `Availability`. A notice with no service
   split keeps the short tinted line.

## Consequences

- `Availability` is in the Design System, the registry, and the docs.
- Platform notices that name services consume it.
