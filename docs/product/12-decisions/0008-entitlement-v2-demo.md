# PDR-0008: Entitlement V2, a demo of a side-by-side step 2

- **Status:** Superseded by [PDR-0016](./0016-extend-access-and-sod-in-requests.md). The demo is removed; extending access and the SoD check moved to the current step 2.
- **Date:** 2026-12-16
- **Area:** Access Requests

## Context

Step 2 of an entitlement request opens empty, then uses a drawer to pick applications and entitlements, and
shows the picks one application at a time. The owner asked for an experiment beside it.

## Decision

1. **Entitlement V2** is a fourth request type card, marked Demo. It creates an ordinary entitlement request
   (`itemsLayout: 'split'`); step 1, the preview and the submitted request are the same.
2. Step 2 is one screen: every entitlement on the left with search and an Application filter, and the
   selection on the right under its application, with access duration, remove, remove all and clear all.
3. Access Duration is in the table and in the selection, and both hold the same value. Setting it on a row
   that is not selected also selects the row.
4. Picks stay when a search or filter hides their rows. The filter narrows the list only.
5. Two tabs (added 2026-12-17). **New Access** leaves out what the person already has, since asking for it
   again does nothing. **Extend Current Access** lists what they have and when it ends, to extend. Both feed one
   selection, so one request can ask for new access and extensions.
6. An extension ends after the access it extends, never before. Permanent access is listed but cannot be
   selected. Access that has ended is not current, so it is requested again under New Access.
7. The preview marks each extension. The reviewer sees how many of the items are extensions.

## What others do

- Oracle Identity Governance: pick several catalog items, add them to a request cart.
- SailPoint: one combined list to pick from, then a review page.
- NetIQ Identity Governance: the cart is checked for toxic combinations before it is submitted.
- Emplifi and PatternFly: a selection outlives search, filter and paging, with its count always in view.

## Open

- Keep V1 or V2, then delete the other along with `itemsLayout`.
- Show SoD conflicts in the selection before submit, as NetIQ does.
