# PDR-0015: A manager reviews a person's access in one table

- **Status:** Accepted
- **Date:** 2026-12-18
- **Area:** Certifications
- **Amends:** [PDR-0010](./0010-user-access-review.md), items 1, 5, 7 and 8 (the screen). Its rules for what a decision does are unchanged.

> **Amended 2026-12-21 (owner decision): the per-person page is removed.** Review on the manager's list opens the review drawer straight away, on the person's riskiest open item. The drawer's list already groups access by role and account, so the table repeated it. The Open SoD Violation mark moves into the drawer's subtitle. Approve Low Risk is replaced by Bulk Action in the drawer: check items, then make one decision for all of them. The per-person Outcome tab is gone with the page.

## Context

The page from PDR-0010 was correct but hard to use. To make 8 decisions a manager faced seven tabs, a
nested list that mixed in access they could not decide on, and a separate pane with a form. Every
decision, approvals included, asked for a written reason.

A first rework put each application in an accordion. The owner rejected it: a person with 40 applications
gets 40 closed boxes, with no way to search, compare or decide across them.

## Decision

1. **One table, one row per decision.** Roles, accounts, directly assigned entitlements and licenses, with
   type, application and risk as columns. It reads the same at 8 items or 800.
2. **Search, filter by application or type, sort and page.** Searching also finds a role by what it grants.
3. **Approve is one click on the row.** Everything that needs more opens in one drawer: a reason, a date, a
   person, and what is behind the access. The access name opens the same drawer.
4. **The line under the name is the one fact that helps decide**: how many entitlements a role grants,
   whether an account is used, or which role also grants an entitlement.
5. **Only a rejection needs a reason**, as `BR-CERT` states.
6. **Bulk Approve, Reject and Reassign** use the table's selection strip, when the campaign allows bulk action.
7. **A decided row keeps its place** until the view, search or filter changes, so the next click never lands
   on a different row. When the page opens, what is left to review comes first.
8. **Access only a role grants has no row.** There is nothing to decide on it; it is listed in the role's drawer.
9. **Outcome is a tab**, opened by the last decision. It lists what is removed and what stays although it was
   rejected, with the role that keeps it. The header then offers the next person.
10. **Verification asks one question**: "Do these user identities report to you?", answered Yes or No.

## Alternatives

- **Accordions per application.** Easy at 3 applications, unusable at 40.
- **A list of applications beside a table.** A second place to look, and it prevents decisions across applications.
- **One item per screen.** Simple, but slow, and it hides how much is left.

## Assumptions to confirm with the product team

- Approvals can be recorded without a reason. The other review types still ask for one.

## Impact

Adds `AccessReviewDrawer.tsx`; replaces `AccessItemPane.tsx` and `AccessSummaryDrawer.tsx`. `DecisionForm`
gains `justificationRequired`.
