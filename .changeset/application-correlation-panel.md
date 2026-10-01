---
"@akiga/design-system-app": minor
---

Build out the application Reconciliation tab's Correlation section (was a "coming soon" placeholder). It links the accounts a connector imported to existing identities, by rule:

- A "Last run" band (mirroring Reconciliation's) with a **Run correlation** action, disabled until a rule is bound.
- A **Correlation rule** card: when none is bound, choose to create a new rule or copy an existing one from System Settings; when bound, a summary (matching mode, threshold, matchers, auto-link) with **Edit rule** and a "Manage in System Settings" link. Reuses the existing `IdentityCorrelationDrawer` (now accepts a `presetApplicationId`) and `CorrelationConfig` model — correlation rules stay a single source of truth.
- **Results of last run** stat tiles (Total / Auto-linked / Manually linked / Needs review / No match) with the "matched by" attribute breakdown.
- A **Needs review / No match / Linked** tabbed table (DataTable + search) with per-row Accept/Reject, Link manually, and Unlink that update the counts live.

Adds a run/results model at `src/data/correlation-runs.ts` (the rule model already existed); apps with a configured rule show a populated last run, others start empty and populate after creating a rule and running.
