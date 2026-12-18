# PDR-0016: An entitlement request can extend access, and shows the SoD violations it causes

- **Status:** Accepted
- **Date:** 2026-12-18
- **Area:** Access Requests
- **Supersedes:** [PDR-0008](./0008-entitlement-v2-demo.md)

## Context

Entitlement V2 was a demo of another step 2. The owner chose to keep the current step 2 and take from V2 the
option to extend access, and to show SoD violations where the selected access is listed.

## Decision

1. **The drawer has a third tab, Extend Current Access**, beside Apps and Entitlements. It lists what the
   person holds and when it ends, soonest first. One selection holds new access and extensions.
2. **Access already held is left out of Apps and Entitlements**, since asking for it again does nothing.
3. Permanent access is listed but cannot be selected. Access that has ended is requested again as new.
4. **The end date is set in step 2, not in the drawer**, with the same control as new access. An extension ends
   after the access it extends.
5. **Saving the drawer checks the active SoD policies** against what the person holds plus what is requested.
   A notice above the list names the policy and both sides of the conflict, and says whether each is requested,
   extended or already held. The rows and their application are marked too.
6. Only violations this request takes part in are shown, not ones the person already has.
7. **It warns and does not block.** The notice is repeated on the preview, and the submitted request tells the
   approver what it would violate.
8. A technical role request is checked the same way, by what the role grants.

## Open

- `BR-SOD` says a preventive policy blocks the request. SoD policies have no preventive or detective setting yet.
  When they do, a preventive one should block here.
- Application requests are not checked: they ask for an account, not for specific entitlements.
