# PDR-0004: Fulfillment policies assign manual provisioning tasks

- **Status:** Accepted
- **Date:** 2026-12-16
- **Area:** Policies, Provisioning Tasks

## Context

A provisioning task that no connector can do waits for a person. The real product (miniOrange IGA)
decides who with a fulfillment policy: a grid of 11 operations by four assignee columns, plus a list
of applications. Two things are hard to read there: an empty row silently uses the default policy
without saying who that is, and the Default Policy's Applications tab is an empty page.

## Decision

1. A fulfillment policy holds the applications that follow it and, per operation, who does the work:
   Application Owner, User Manager, Entitlement Owner (where the task has one) or governance teams.
2. The operations are one table: operation, type and who it is assigned to. Selecting rows adds
   assignees, replaces them, or returns them to the Default Policy (owner, 2026-12-17; it was one
   settings row per operation, where giving one person every task meant replacing everyone else).
   An operation with nobody assigned names who the Default Policy assigns.
3. The Default Policy lists the applications it covers, read-only. It is always active and complete.
4. A policy can be activated once it has one operation assigned and one application.
5. A pending manual provisioning task names its assignees from the policy.

## Assumptions to confirm with the product team

- Everyone assigned receives the task and the first to complete it closes it.
- Adding an application that already follows a policy moves it, rather than being refused.

## Alternatives

- **Copy the checkbox grid**: rejected. Four columns of mostly empty boxes hide the fallback, and
  every new governance team still needs a second control. The table keeps one column for everyone.
- **A field per application**: rejected. It repeats the same choice for every application.

## Impact

Rules `BR-FULFILLMENT-001` to `003`. Screens at `/iga/fulfillment-policies`; data in
`src/data/fulfillment-policies.ts`.
