# PDR-0005: Out-of-band review rules can be shared by a policy

- **Status:** Accepted
- **Date:** 2026-12-16
- **Area:** Policies, Reconciliation

## Context

Which changes made outside IGA need review, and by whom, is set on each application. An administrator
with many applications repeats the same choices and cannot see which applications differ.

## Decision

1. An **Out-of-Band Detection Policy** holds the same rules an application has (needs review, reviewers,
   attributes watched) and the applications that follow it.
2. An application follows at most one. While it is active, the application shows the policy's name
   instead of its own settings (on its Policies tab, PDR-0006). Otherwise the application uses its own settings, which are kept.
3. There is no default policy: an application outside every policy already has its own settings.
4. A policy never accepts changes that are already pending. Setting an application's own rules still
   does, after a warning with the count; across many applications that is too much to accept at once.
5. A new policy starts with every change needing review.
6. **One set of reviewers covers every kind of change**, in a policy and in an application's own settings
   (owner, 2026-12-17). It replaces reviewers per kind of change. Settings saved before keep everyone who
   was named on any kind. A role that cannot review a change (a new account has no manager) leaves it to
   the other reviewers and administrators.

## Alternatives

- **Replace the per-application settings**: rejected for now. One-off applications need them, and
  nothing has to be migrated.
- **Let an application override part of a policy**: rejected. Nobody could tell which rule applies.

## Impact

Rules `BR-OUTOFBAND-001` and `002`. Screens at `/iga/out-of-band-policies`. List, detail and application
picker are shared with Fulfillment Policies (`src/components/product/policies`, `src/data/policy-store.ts`).
