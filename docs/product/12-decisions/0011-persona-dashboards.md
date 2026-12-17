# PDR-0011: Reviewer and end-user dashboards lead with what needs action

- **Status:** Accepted
- **Date:** 2026-12-17
- **Area:** Dashboard

## Context

Both dashboards were placeholders. The real product has a Governance Dashboard (owned assets, certification
and access request totals, pending items, provisioning tasks) and a Self Service Dashboard (assets held,
profile, requests, decisions, quick actions). Both can be customized.

## Decision

1. **Reviewer:** one tile and one card per queue in the sidebar: requests, certifications, work items, SoD
   violations and sponsored users. The earliest due comes first; violations go by risk. A tile says how
   many are overdue.
2. **End user:** tiles count the access held. Cards show access ending within 30 days with Extend, requests,
   decisions per item, request status, the profile, and a way to start a request.
3. **A row opens its item.** Work items have no page of their own, so those rows open the list.
4. **Counts come from the list they open**, through `src/data/reviewer-queue.ts` and the existing stores.
5. **Every dashboard is arranged the same way.** `CustomizableDashboard` takes a spec, and each dashboard
   saves its own layout. All Identities uses it too, with cards only (added 2026-12-17).

## Left out

- Owned assets on the reviewer dashboard: the prototype has no Owned Assets pages to open.
- Provisioning tasks for the reviewer, and Emergency Access for the end user: neither is in that persona's
  navigation here.

## Impact

Screens at `/iga/reviewer/dashboard` and `/iga/enduser/dashboard`. Metrics added to `metrics.json`.
