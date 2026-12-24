# PDR-0006: An application's policies live on one tab

- **Status:** Accepted
- **Date:** 2026-12-16
- **Area:** Applications, Policies

## Context

An application's approval policy had its own tab, its out-of-band review rules sat among the connections
in Configure, and its fulfillment could only be set from the policy's side.

## Decision

1. The Approval Policy tab becomes **Policies**, right after Configure: Approval, Out-of-Band Detection and
   Fulfillment, one row each. `?tab=approval` still opens it.
2. Out-of-Band Detection and Fulfillment each use **custom settings** or **a policy**. Approval stays attach-only.
3. Both choices stay on the card as radio options, **Policy** and **Custom**, and the chosen one carries its
   control. Choosing Policy opens the picker and takes effect once a policy is picked; closing the picker
   changes nothing. Choosing Custom applies at once. A segmented switch, and an Attach Policy button with the
   way back in a menu, were both tried: the first showed Policy chosen before one was attached, the second
   hid the other choice.
4. Custom settings are kept while a policy applies. Custom fulfillment starts as a copy of the policy the
   application leaves, and an operation left empty still uses the Default Policy.
5. The review switch moves here from Configure, so it is set in one place. Out-of-Band Detection is
   shown only for connected applications.
6. Out-of-Band Detection starts with its review switch. A policy or custom settings matter only while review
   is on (`BR-OUTOFBAND-003`).

## Impact

Rule `BR-APPPOLICY-001`. The setup checklist lists **Policies** after Configure (named like the tab since 2026-12-24), as the tabs do.
