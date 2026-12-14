# ADR-0068: Filter drawers open from FilterButton; some lists have no search

- Status: Accepted.
- Date: 2026-12-14
- Records a convention already in force (ADR-0059).

## Context

Toolbars rendered "Filter (1)" as button text, copied from an outdated screen, while the DS had a
FilterButton with a count pill. Separately, a search box beside a filter that already picks the same
things is a second way to do one job.

## Decision

- The trigger for a `FilterDrawer` is `<FilterButton count={n} />`: the active count as an orange pill.
  Never a hand-built "Filter (n)" button.
- A list whose filter already covers what a search would match is filter-only: FilterButton then
  QuickFilter chips, left-aligned, no search input. First case: the admin SoD Policy Violation list
  (`SodViolationsList searchable={false}`). Do not add a search box by reflex.

## Consequences

- Before copying a toolbar from another screen, check the DS for the component.

## Alternatives Considered

- *Always show search*: duplicates the filter on lists where the filter is the better tool.
