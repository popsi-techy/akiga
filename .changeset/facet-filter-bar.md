---
"@akiga/design-system-app": minor
---

New FacetFilterBar: the filters on the toolbar, one dropdown per facet.

Each facet is a secondary button with a chevron, in the FilterButton look; a set
one shows FilterButton's brand count pill. Clicking it opens
its options under it, where a person shows with avatar, name and email, and each option shows
how many rows it would leave. Picks are staged: Cancel discards them and
Apply Filter applies them, the same contract as FilterDrawer. QuickFilter chips sit after a
divider, and Clear All appears once anything is set. FilterOption gains `count`.

The admin SoD Policy Violation list uses it in place of search + Filter drawer.

A `more` slot sits right after the facets for a "More Filters" FilterButton that
opens a FilterDrawer with the remaining categories (on the SoD list: Severity and
Violated Combinations). Clear All clears those too.
