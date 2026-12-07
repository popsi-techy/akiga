# ADR-0043: An Accordion for secondary records, and the workflow page leads with its Active version

- Status: Accepted.
- Date: 2026-12-07

## Context

A workflow keeps a numbered history: one Active version that new lifecycle events run, drafts saved
but never activated, and versions that ran before and were replaced. The developer build showed every
version as an equal card in a grid, so the version that runs today read as one tile among five, and
the history took the first view away from the flow it describes.

Collapsible sections already existed in the product, each built by hand (the run panel's Attached
Policies, the review drawer's Assignment Methods). There was no shared component for "a section that
belongs on the page but not in its first view".

## Decision

1. **`Accordion`** joins the Design System: one bordered section, collapsed by default, whose whole
   header is the toggle. The header says what is inside before it is opened: an optional neutral
   `IconTile`, the title with its count, one line of description, a right-aligned summary, and the
   chevron. `padding="none"` lets a list or table run edge to edge.
2. **The workflow detail's Workflow tab leads with the Active version** — its flow, trigger and
   version details, with a header saying which version runs and since when. Every other version sits
   below in one `Accordion` ("Other Versions (n)", summary "2 Drafts · 2 Inactive"), each a row with
   its change note, who updated it and when, and its actions: View (a drawer with that version's
   flow), Activate (confirmed; the previous Active version becomes Inactive), Edit in Builder
   (drafts), Delete (confirmed; never the Active version).

## Consequences

- Versions are read and changed through `src/data/workflow-versions.ts`, seeded per workflow and
  kept in the browser like the other prototype stores.
- Hand-built collapsibles can move to `Accordion` as they are next touched.
- The builder's Versions panel still uses its own demo history; it should read the same data module
  when it is next changed.
