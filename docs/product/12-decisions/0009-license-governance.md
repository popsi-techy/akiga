# PDR-0009: License governance finds unused licenses by policy

- **Status:** Accepted
- **Date:** 2026-12-17
- **Area:** Administration, Applications

## Context

The real product lists applications with licenses and, per application, three tabs: Licenses, Reclaim
Candidates and Policies. A dormancy policy holds only a number of days, so a second policy on the same
application adds nothing.

## Decision

1. **Administration > License Governance** lists every application with licenses; each opens the same three
   tabs.
2. An **inactivity policy** belongs to one application and sets the days without a sign-in. It covers all
   licenses or chosen ones, and the form says how many licenses match before it is saved.
3. Detection runs when an administrator starts it. What matches becomes a reclaim candidate.
4. **Reclaim** removes the license from the user and shows in Provisioning Tasks. **Dismiss** leaves it for
   a set time, or with no end date. Both need a justification and work in bulk.
5. A row gives the reason (days without a sign-in, inactive user, orphan account) in place of a risk
   level, which did not say what it measured.
6. **The application's own page lists its licenses, to read only** (Application Resources > Licenses, added
   2026-12-17), and only when it has some. It links to License Governance when licenses wait for a decision,
   so reclaiming happens in one place.

## Assumptions to confirm with the product team

- When several policies match a license, the one with the fewest days is shown.
- A reclaim succeeds at once in the prototype; the product may wait for the connector.

## Impact

Rules `BR-LICENSE-001` to `003`. Screens at `/iga/license-governance`; data in
`src/data/license-governance.ts`. The Microsoft Entra ID Overview reads its license usage from there.
