# PDR-0010: A manager reviews all access of a user identity, each grant once

- **Status:** Accepted; the screen is amended by [PDR-0015](./0015-user-access-review-table.md)
- **Date:** 2026-12-17
- **Area:** Certifications

> **Amended 2026-12-21 (owner decision), see PDR-0015: the per-person page is removed.** Review on the manager's list opens the review drawer straight away, on the person's riskiest open item. The drawer's list already groups access by role and account, so the table repeated it. The Open SoD Violation mark moves into the drawer's subtitle. Approve Low Risk is replaced by Bulk Action in the drawer: check items, then make one decision for all of them. The per-person Outcome tab is gone with the page.

## Context

In a User Manager campaign the reviewer saw only accounts and the entitlements on them. A person also
holds business roles, technical roles and licenses, and these overlap: a role grants an entitlement that
is also assigned directly, or two roles grant the same one. A decision on one of them can have no effect.

Other products list roles, accounts and entitlements per person. SailPoint keeps an entitlement another
role still grants, and does not let a role's entitlement be revoked alone. Oracle removes the
entitlements when the account goes. None was found to show the reviewer the combined result before sign-off.

## Decision

1. **One page per user identity**, at `/iga/reviewer/access-certification/[id]/[identityId]`. All Access
   lists roles, then each application with its account, entitlements and licenses. Further tabs show
   applications and each type.
2. **Access is decided where it is granted** (`BR-CERT-004`). A role, an account, a direct entitlement
   and a license each get one decision. An entitlement only roles grant has none: it names its roles.
3. **Rejecting an account takes what is assigned to it** (`BR-CERT-005`), and asks for no further decision.
4. **An account stays while a role needs it** (`BR-CERT-006`).
5. **Connections are shown both ways.** A role lists what it grants, an account what is on it, an
   entitlement every way it is granted. Each row opens that item.
6. **Reject says what will happen first**: what is removed, what stays and what keeps it.
7. **An application takes one decision** for everything assigned in it directly. Items can also be
   selected and decided together when the campaign allows bulk action.
8. **Outcome** adds the decisions up per person: removed, rejected but kept by another grant, not reviewed.

## Adding a type

Add it to `REVIEW_TYPES` and return its items from `accessOf` in `src/data/user-access-items.ts`, and give
it an icon in `accessReviewParts.tsx`. The tab, list, counts, bulk decision and outcome follow.

## Assumptions to confirm with the product team

- A campaign includes every type. The campaign wizard has no setting to leave one out.
- Completed campaigns keep the scope they ran with.
- An inherited technical role is decided through its business role, unless it is also assigned directly.

## Impact

Replaces the review drawer in `UserManagerReview.tsx`. `ReviewParts.tsx` no longer disables decisions for
role-only access, because that access no longer has a form.
