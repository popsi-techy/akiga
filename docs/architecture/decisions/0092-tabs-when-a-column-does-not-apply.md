# ADR-0092: Kinds of record that need different columns get their own tabs

- Status: Accepted.
- Date: 2026-12-23

## Context

Identity Types listed external and internal types in one table. An internal type has no requesters
and no onboarding form, so its row read "Not Applicable" twice, and Class was a column that only
explained why.

## Decision

- When a column can never apply to one kind of record in a table, the kinds are different lists. Give
  each its own tab, with the columns that matter to it.
- The column that named the kind goes away, since the tab says it.
- The create button names the kind of the open tab ("Add Internal Identity Type"), and its form does
  not ask for the kind again.
- The tab is in the address, so Back from a record returns to it.
- A column that is only empty for now ("No Requesters") is not a reason to split: that is a state.

## Consequences

- Records of both kinds cannot be compared or searched together. Where that is a real job, keep one
  table and leave the column out instead.

## Alternatives Considered

- *One table with a class filter*: the empty columns stay until someone filters.
