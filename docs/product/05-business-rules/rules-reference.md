# Business Rules — Reference

The precise behavior of the product, grouped by area. **Normative source of truth:**
`registries/product/business-rules.json` (stable `BR-` IDs). This page explains the logic and its
UX implications. These are **enterprise defaults** — change any via a PDR.

## Approval (`BR-APPROVAL-*`)
- **Routing** (`001`): manager → then owners of requested items; high/critical risk adds a step.
  Show the full chain and current step.
- **Escalation** (`002`): overdue after 3 business days → escalate to approver's manager; never
  auto-approve. Overdue = warning intent.
- **No self-approval** (`003`): can't approve your own request; escalate instead.

## Risk (`BR-RISK-*`)
A score from 0 to 100, bucketed:

| Score | Level | Intent |
|-------|-------|--------|
| 0–24 | Low | success/neutral |
| 25–49 | Medium | info |
| 50–74 | High | warning |
| 75–100 | Critical | error |

- **User identity score** (`001`): the most severe problems set the start (0, 25, or 50 plus 10 for each further one, up to 70), then points from access
  posture, activity and drift, review hygiene and lifecycle context raise it (PDR-0018). The score ranks
  people; it never replaces a rule.
- **Request risk** = max item risk, +1 level if it introduces an SoD conflict. Approvers see risk
  before deciding. **One badge, one color mapping, everywhere.**

## Ownership (`BR-OWNERSHIP-*`)
- Every application/entitlement/role **must** have an active owner; ownerless objects are flagged
  and routed to admin. Owner is required at create time.
- Ownership transfer preserves history and reassigns the prior owner's open approval tasks.

## Certification (`BR-CERT-*`)
- **Assignment**: user-access → manager; app/role/entitlement → owner; else admin.
- **Revoke → deprovision** (simulated); revoke requires a comment. Certify records evidence
  (reviewer, time, comment).
- **No self-certification**: reassign self items to manager.
- **Decided where granted**: role, account, direct entitlement and license each get one decision;
  access only a role grants follows the role (PDR-0010).
- **Account takes its access**: rejecting an account removes the entitlements and licenses assigned to it.
- **Account stays for a role**: a rejected account is kept while a role that is not rejected needs it.

## Access duration (`BR-DURATION-*`)
- Permanent or time-bound (30/90/custom). Time-bound auto-expires, notifies 7 days prior, and
  offers renewal. **High-risk access defaults to time-bound.** Show a countdown on granted access.

## Emergency access (`BR-EMERGENCY-*`)
- Always time-bound (**default 4h**), auto-expires, never permanent. Prominent countdown.
- **Mandatory post-use review** by admin; unreviewed grants stay flagged.

## Separation of Duties (`BR-SOD-*`)
- **Preventive** policies block at request time (or require a justified, time-bound exception) —
  show both conflicting sides inline in the cart.
- **Detective** policies don't block; they raise an **open violation** for remediation.
- **Exceptions** need justification + expiry; on expiry the violation reopens.

## Lifecycle / JML (`BR-LIFECYCLE-*`)
- **Joiner**: birthright roles from department/title; exceptions → manager.
- **Mover**: compute access delta; risky removals need manager confirmation; show before/after
  diff.
- **Leaver**: revoke all access + disable accounts by effective date; residual access is flagged.

## Applications and accounts (`BR-ACCOUNT-*`)
- **Provisioning off means no connector**: when an application's automated provisioning is off, it
  has no Configure and no Reconciliation anywhere (the tab, the setup checklist step, the Overview
  card, sync findings, "Last Synced" shows "Not Connected"). Its inventory is kept by hand under
  Application Resources. Gate: `applicationShowsConfigure` (`data/application-setup.ts`).
- **An app account holds only its own application's entitlements** (a Salesforce account holds
  Salesforce entitlements). This reverses an earlier multi-application rule; the Add Entitlements
  picker still lists all applications until the owner decides to re-scope it.
- **An app account has no Manager and no Status in the UI** (no column, row, chip, filter or field).
  The manager belongs to the linked user identity. The stored `status` field stays but is never shown.
- **Orphan = not linked**: an orphan account is not linked (correlated) to a user identity. Fixing it
  means linking it (or ignoring or deleting it).
- **Roles span applications**: a technical or business role can bundle access from several
  applications, so no application is shown on a role. In SoD use `AccessLead` / `accessAppName()`.

## SoD resolution parties (`BR-SOD-PARTIES`)
- The SoD Policy Violation UI shows three parties only: **System** (detects, carries out
  revocations), the **user who violated** the policy, and the **reviewer** who resolves it. The seed's
  risk approver (`acceptance.approverName`) is never displayed; a risk acceptance shows duration,
  expiry and justification only.

## Fulfillment (`BR-FULFILLMENT-*`)
- **One policy per application** (`001`): adding an application to a policy moves it from its current
  one. With no active policy, or for an operation with nobody assigned, the Default Policy applies.
- **The Default Policy is always complete** (`002`): always active, never deleted, and someone is
  assigned for every operation.
- **First to complete closes the task** (`003`): everyone assigned receives it. Entitlement Owner can
  be assigned only to delete, assign and remove entitlement tasks.
- A fulfillment policy decides who does the work, never who approves it. See
  [PDR-0004](../12-decisions/0004-fulfillment-policies.md).

## Out-of-band detection (`BR-OUTOFBAND-*`)
- **An active policy replaces the application's own rules** (`001`): one policy per application; the
  application's own review settings are kept and apply again when it leaves the policy.
- **A policy never accepts pending changes** (`002`): its rules apply to changes found from then on.
- **Review is on or off before any policy applies** (`003`): off accepts every change, policy or not.
- **One set of reviewers for every kind of change** (`004`): set once on the Reviewers tab, not per change.
- See [PDR-0005](../12-decisions/0005-out-of-band-detection-policies.md).
- **Accepting a change updates the account** (`005`): a granted entitlement is assigned with
  Out-of-Band as its method; a revoked one is taken off.
- **Every change found has a provisioning task** (`006`): already Provisioned, with a
  chip for whether its review is done.

## Assignment method (`BR-ASSIGNMENT-*`)
- **One vocabulary for how access was assigned** (`001`): Direct Assignment, Access Request,
  Birthright, CSV Import, Technical Role, Business Role, Parent Entitlement or Out-of-Band, on an
  account's entitlements and a user identity's roles. A role is never Out-of-Band.

## An application's policies (`BR-APPPOLICY-*`)
- **Custom settings or one policy, never both** (`001`): out-of-band detection and fulfillment each use
  one or the other, set on the application's Policies tab. Custom settings are kept while a policy applies.
- See [PDR-0006](../12-decisions/0006-application-policies-tab.md).

## License governance (`BR-LICENSE-*`)
- **A license is unused when an active policy says so** (`001`): its holder has not signed in for the days
  an inactivity policy of the application sets.
- **Nothing is reclaimed without a decision** (`002`): detection only flags; reclaiming and dismissing need a
  justification.
- **A dismissal lasts as long as it says** (`003`): detection skips the license until then.
- See [PDR-0009](../12-decisions/0009-license-governance.md).

---
### How AI should use this
When generating any logic-bearing screen, find the relevant `BR-` rule(s) in `business-rules.json`
and honor both the **logic** and the **`ui` hint**. If a needed behavior isn't covered by a rule,
that's a gap — raise it in `12-decisions/open-questions.md` (and add a PDR + rule) rather than
inventing behavior silently.
