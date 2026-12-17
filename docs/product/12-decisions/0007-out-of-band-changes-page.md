# PDR-0007: Out-of-band changes have one page for all applications

- **Status:** Accepted
- **Date:** 2026-12-16
- **Area:** Administration, Reconciliation

## Context

Changes made outside IGA were listed per application. An administrator could not see everything pending,
and the feature was called both Inbound Changes and Out-of-Band Detection.

## Decision

1. **Administration > Out-of-Band Changes** lists every connected application's changes, after SoD Policy
   Violation: policies set the rules, Administration holds what they catch.
2. It is the only administrator list. The application's Reconciliation tab shows sync history only; its
   Overview says how many changes are pending and opens this page filtered to that application. Reviewers
   keep Work Items, on the same screen (`OobChangesQueue`).
3. The applications with the most pending changes are quick filters.
4. The name is **Out-of-Band Changes** everywhere. "Inbound" also describes an ordinary sync.

## Alternatives

A tab on Provisioning Tasks (those carry out a decision; these wait for one), or the Applications list
(for finding an application, not for daily review).
