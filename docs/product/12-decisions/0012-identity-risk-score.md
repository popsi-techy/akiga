# PDR-0012: A risk score for internal user identities

- **Status:** Accepted. The calculation is superseded by [PDR-0018](0018-risk-score-starts-from-the-worst-problem.md)
- **Date:** 2026-12-17
- **Area:** Risk, Directory

## Context

Entitlements, roles and SoD violations have a risk score; a person did not. Risk Analysis showed two charts
and two long tables, with no answer to "how risky is this person, and why". SailPoint IdentityIQ caps how
much each part can add and lowers the score for risk that was reviewed and allowed. Saviynt describes peer
coverage, SoD conflicts and criticality as signals. Sophos splits a score into contributing factors.

## Decision

1. **0 to 100, four factors, each with a maximum.** SoD violations 40, high-risk access 25, peer outliers 20,
   unused accounts 15. The levels are the shared bands (BR-RISK-001).
2. **Every point has a reason.** The tab shows the points of each factor and the items behind them. "How It
   Is Calculated" lists the same rules the calculation reads.
3. **An accepted risk counts half** until it ends, then in full. A violation resolved by revoking access
   counts nothing, unless the application refused the revocation.
4. **An outlier has to be unusual in every peer group of the person** and carry at least Medium risk. What a
   whole department has is not odd, and rare but harmless access is not a risk. Groups with fewer than five
   members are left out.
5. **The same item can count in more than one factor.** Critical access that no peer has is worse than
   critical access everyone has.
6. **A disabled user identity has no score**, because it has no access.
7. **The tab is cards only.** A card opens its full list in a drawer. The score also shows beside the status
   on the identity and as a column and filter on Internal Identities.

## Assumptions to confirm

- The points and maximums are a starting point. Should administrators be able to change them?
- Should external and non-human identities get the same score?
- Score history is not kept, so there is no trend.

## Impact

`src/data/identity-risk.ts`, the Risk Analysis tab, the Internal Identities list, BR-RISK-001.
