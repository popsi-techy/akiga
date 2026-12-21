# PDR-0017: Fulfillment and out-of-band review are one Provisioning Policy

- **Status:** Accepted
- **Date:** 2026-12-18
- **Area:** Provisioning, Out-of-Band Detection
- **Supersedes:** parts of [PDR-0004](./0004-fulfillment-policies.md), [PDR-0005](./0005-out-of-band-detection-policies.md), [PDR-0006](./0006-application-policies-tab.md)

> **Amended 2026-12-21 (owner decision), for now:** Out-of-Band Changes is its own sidebar item again, just above Provisioning Tasks, at `/iga/out-of-band-changes`, instead of a tab of Provisioning Tasks. The application Overview and notification links go there. The one Provisioning Policy is unchanged.

## Context

An application had two shared policies for the two directions of a change: a Fulfillment Policy (who does
manual provisioning work) and an Out-of-Band Detection Policy (which changes made outside IGA are reviewed).
They were set up in two places, grouped applications differently, and out-of-band review also had an on/off
switch on each application, so "no policy" meant "accept everything". The persona audit (F7, F20) found the
spread hard to follow.

## Decision

1. **One Provisioning Policy** holds both: a **Task Assignment** tab (who completes each manual operation) and
   an **Out-of-Band Review** tab (which kinds of change are held, and who reviews each). Governance Rules lists
   one entry, Provisioning Policies, at `/iga/provisioning-policies`.
2. **Reviewers are set per kind of change.** Each row has its own reviewers: application owner, entitlement owner,
   user manager, governance teams or user identities. Select rows to **Add Reviewers**, **Replace Reviewers**,
   **Require Review**, **Auto-Approve** or **Use Default Policy** for several at once. A role that cannot review a
   kind of change (no entitlement owner on an account change) is left off that row.
3. **The Default Policy** applies to every application without an active policy of its own. It cannot be
   deleted or deactivated, and every kind of change it reviews needs a reviewer. On any other policy, an
   operation or a reviewed kind with nobody named falls back to the Default Policy's, and the row says who.
4. **No on/off switch for out-of-band review.** Every application is governed: by its policy, the Default
   Policy, or settings of its own. A kind of change that is not held is accepted automatically, as before.
5. **The application's Policies tab is unchanged in shape.** Fulfillment and Out-of-Band Detection keep their
   cards, each choosing Policy or Custom. Choosing a policy on either card puts the application under it for
   both; choosing Custom on one keeps the other on the policy.
6. **Out-of-Band Changes is a tab of Provisioning Tasks** (`?tab=out-of-band`, with `&application=`), not its own
   Administration entry. The old routes redirect.
7. A change already pending stays pending when a policy changes; only changes found from then on follow it.

## Open

- An application's own out-of-band settings still name one set of reviewers for every kind of change. Per-kind
  reviewers there would match the policy, if asked for.
