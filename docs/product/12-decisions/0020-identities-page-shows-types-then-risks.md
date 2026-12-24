# PDR-0020: The Identities page shows the identity types, then their risks

- **Status:** Accepted
- **Date:** 2026-12-24
- **Area:** Directory

## Context

Identities in the sidebar opens a page (PDR-0019). That page was a dashboard of charts, so a person could not see
which types of identity exist or where to go next.

## Decision

1. **A card for each identity type comes first:** Internal, External, and Non-Human once it is on. It shows how many
   there are and who they are, and opens the list.
2. **Only identities.** An account belongs to an identity and a group holds accounts, so App Accounts, IAM Groups and
   Orphan Accounts are not on this page.
3. **Risks come below, a dashboard card for each.** Risk level is a donut, because it splits everyone. The other
   risks are lists of up to four people, because they usually hold a few and the next question is who. Each risk keeps
   its own card, and one with nobody in it stays and says so. The page may scroll.
4. **A count opens exactly the rows it counted.** The lists read their filter from the address
   (`?status=inactive&accounts=has`), so the filter shows as on and can be cleared.
5. **No Customize here.** The page is short and its order is the point.

## Impact

`AllIdentitiesOverview`, `NavCard` (`countStyle="stat"`), `navigation.json` descriptions, an App Accounts filter on
Internal Identities, a Status filter on External Identities, `lib/filter-params.ts`.
