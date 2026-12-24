# PDR-0018: The identity risk score starts from the worst problem

- **Status:** Accepted
- **Date:** 2026-12-24
- **Area:** Risk, Directory
- **Supersedes:** the calculation in [PDR-0012](0012-identity-risk-score.md), points 1 and 7. Points 2 to 6 stand.

## Context

Four capped factors added up to a score. On our sample data that hid what matters: one Critical SoD violation
alone read as Medium, and people with 6 and 27 high-risk items both scored 45. Access granted outside the
platform and overdue reviews counted nothing. The research is in
[competitor-identity-risk-scores.md](../../research/competitor-identity-risk-scores.md).

## Decision

1. **Score = start + (100 − start) × points ÷ 100.** The worst problem sets the start: 50, 25 or 0.
   A severe problem is an open Critical SoD violation, an unused account with Critical access, or Critical access granted
   outside the platform. Each further one starts the score 10 higher, up to 70. Without this, someone with two severe
   problems scored almost the same as someone with one, and 200 unused administrator accounts could not reach Critical.
2. **Four categories, seven factors, 100 points.** Access & Entitlement Posture 65 (SoD 30, high-risk access 25,
   peer outliers 10), Activity & Drift 20 (unused accounts 10, out-of-band access 10), Governance & Review
   Hygiene 10 (overdue reviews), Identity & Lifecycle Context 5 (no active manager).
3. **High-risk access and peer outliers add points in steps**, so a large amount never looks like a small one.
4. **An unused account counts by its most powerful access.** An unused administrator account starts at 50.
5. **Someone who leads others and reports to nobody is not missing a manager.**
6. **The person's score comes with what lowers it**, with the score each action brings. An option that would not move the
   score is not offered. The number counts only that action's own factor, so the real drop can be larger.
7. **The score ranks; it does not enforce.** Violations, leavers and ended contracts keep their own rules.
8. **The tab is read in steps.** First the score, its reasons and how low it can go;
   **Reduce Score** opens the actions, and ticking them previews the score they bring together. Then one line per category, closed.
   A category opens in place to its factors and worst items, and the full lists open in drawers. 
   **How It Is Calculated** has three tabs: this person's score line by line, worked examples, and every rule with an
   example. It shows what each thing added and never a formula, so the screen holds when the calculation changes.
9. **One Critical SoD violation makes a person High, not Critical.** The violation itself still shows as Critical.
   How the score grows from here is in the [identity risk score plan](../05-business-rules/identity-risk-score-plan.md).

## Not built yet

- A fixed rule for a disabled person whose accounts are still active.
- Score history, administrator settings for the points, external identities, sign-in signals.

## Assumptions to confirm

The points were tested on sample data only. Check them on real data before customers rely on them.

## Impact

`src/data/identity-risk.ts`, the Risk Analysis tab, Internal Identities, BR-RISK-001. The seeded out-of-band
grants nobody has decided on are now everyday access, with a few powerful exceptions.
