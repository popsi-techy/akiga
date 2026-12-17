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
5. **Every change found has a provisioning task** (owner, 2026-12-17), listed in Provisioning Tasks with
   origin Out-of-Band Change. Its status is **Provisioned**, because the change is already in the
   application. A chip beside its name says whether its review is done (**In Review**, **Reviewed**), and
   Review Change opens the same review as here. A revert is a second change, so a second task.

## Alternatives

A separate tab on Provisioning Tasks (a chip says it, and the tasks stay one list), a
status such as Awaiting Confirmation (the change has happened; only its review is open), or the Applications
list (for finding an application, not for daily review).
