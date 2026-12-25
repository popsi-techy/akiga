# Out-of-Band Detection

One doc for the feature: what it is, how each competitor does it step by step, how we compare, what
we built, and what is still open.

- **Updated:** 2026-12-15 (added provisioning tasks vs out-of-band, §1 and §4.2).
- **Sources:** the competitor research of 2026-12-09
  ([competitor-nested-entitlements-and-out-of-band.md](competitor-nested-entitlements-and-out-of-band.md),
  Feature B, with all vendor links), the dev handoff
  ([out-of-band-detection-handoff.md](../handoffs/out-of-band-detection-handoff.md)) and the prototype code
  as of commit f5daecf.
- **Citations:** numbers in brackets link to the source; the full list is in §9 References.
- **Source quality:** Okta, SailPoint and Microsoft findings come from official docs. Saviynt's
  official docs are behind a login, so its steps come from its public knowledge base and staff forum
  answers. Zluri and Lumos publish nothing technical on this; their cells are **Unclear**.

---

## 1. The Problem in One Paragraph

An **out-of-band (OOB) change** is an access change made directly in a target application, outside
IGA: an admin adds a user to a Salesforce profile in the Salesforce console, or edits a department
in Active Directory. IGA's record and reality drift apart, and nobody approved, reviewed or logged
the change. The feature finds those changes on the next sync, holds them, and lets a person decide
for each: **Accept** it into IGA, or **Revert** it in the application.

**Not the same as orphans.** An orphan is an app account linked to no identity. That is its own
list. An OOB change *on* an orphan links to the orphan record; it does not duplicate it. Okta and
SailPoint blur the two; we keep them apart.

**Not the same as provisioning tasks.** The two run in opposite directions:

| | Provisioning task | Out-of-band change |
|---|---|---|
| Direction | Outbound: IGA → application | Inbound: application → IGA |
| Who started it | IGA: an approved request, a certification revoke, a lifecycle event | Someone outside IGA, in the application's own console or another tool |
| When it exists | Before the change happens in the application | After the change has already happened |
| What a person does | Nothing, unless it fails (then Retry, or a manual task) | Decides: Accept it into IGA, or Revert it |
| Statuses | Pending → In Progress → Provisioned / Failed (also Blocked, Waiting on Prerequisite, Skipped) | Pending → Accepted, or Reverting → Reverted / Revert Failed |
| Where | Provisioning Tasks (Administration) | Reconciliation › Out-of-Band Changes, and Work Items |

> **Changed 2026-12-17 (PDR-0007, point 5).** Every change found now has a provisioning task, already
> Provisioned, that says whether its review is done. The two records still run in opposite directions.

They meet at two points, and both are deliberate:

1. **Revert is a provisioning task.** Reverting an OOB change creates a task with origin
   "Out-of-Band Revert", linked both ways, so the undo is tracked like any other IGA change.
2. **An OOB change can match a pending task.** If the application got ahead of IGA (an admin
   applied an approved request by hand before the task ran), the resolve drawer says **Matches
   Access Request AR-n** or **Matches Provisioning Task PT-n**, so the reviewer knows it was
   expected. The change is still held: the match is evidence, not an automatic accept.

See §4.2 for how each competitor draws this line.

---

## 2. Summary

- **Every vendor detects on sync.** Nobody documents real-time detection. Detection is only as fresh
  as the import or aggregation schedule.
- **Only three vendors have it as a real feature:** Okta, SailPoint (ISC and IIQ) and Saviynt.
  Entra logs changes but cannot act on them. Zluri and Lumos only mention "drift" in marketing.
- **Four remediation models exist:**
  1. Accept and log by default, with optional auto-revoke rules (Okta).
  2. Fire an event that starts a workflow: revoke, notify or micro-certify (SailPoint ISC).
  3. Auto-revoke, or revoke and re-create a normal request (Saviynt).
  4. One approval per change, with automatic reversal on reject (SailPoint IIQ).
- **The market gap:** nobody shows an OOB change as a reviewable record with before and after values,
  a watch-list of attributes, and one-click Accept or Revert, all in one place. Okta's
  Import › Entitlements diff list is the closest, and it is Early Access and buried under Import.

---

## 3. Competitor Steps

How an admin sets it up, what the system does, and how a change gets resolved, per vendor.

### 3.1 Okta Identity Governance: Identity Reconciliation (Early Access)

**Set up**
1. Open the application and turn on identity reconciliation for it.
2. Optionally turn on the weekly **Import All Unmanaged Accounts** setting (AD, Office 365, on-prem
   provisioning, JDBC only). It catches deactivated or incomplete accounts.
3. Optionally add **revocation rules** for the application. Without one, nothing is ever changed
   automatically.

**Detect**
4. The first import becomes the **baseline**.
5. Each later import is compared with what Okta assigned. Differences are reported as **unmanaged
   accounts** (not assigned by Okta, unknown, or status mismatch) and **entitlement drift**.

**Resolve**
6. By default every difference is **accepted and logged**.
7. The app owner reviews it under **App › Import › Entitlements**. Each row shows the user, import
   time, additive or subtractive, the entitlement, accepted or rejected, and who decided. Newest
   first.
8. An accepted difference can later be **Rejected** with a justification, which undoes it.
9. Revocation rules revoke automatically; those rows are attributed to "Okta System".
10. Unmanaged accounts can be sent to a certification.

**Notify:** System Log events and a reconciliation report only. No email.

**Sources:** [[1]](https://help.okta.com/oie/en-us/content/topics/identity-governance/reconciliation/about-reconciliation.htm) [[2]](https://help.okta.com/oie/en-us/content/topics/identity-governance/reconciliation/review-entitlements.htm) [[3]](https://support.okta.com/help/s/article/what-s-new-in-okta-identity-governance)

### 3.2 Saviynt Enterprise Identity Cloud: Out-of-Band Access Detection

**Set up**
1. Admin › Identity Repository › Security Systems › **Endpoints**, open the endpoint.
2. Set **Action for Out of Band Access Detection** to either:
   - **Deprovision Access**, or
   - **Deprovision Access and Re-create Access Request** (revoke, then send it through a normal
     request).
3. **Run the baseline job first.** It stamps existing access as legitimate. Skip it and every piece
   of pre-existing access is treated as OOB and revoked.

**Detect**
4. Reconciliation imports account-entitlement rows. Any row **without a Saviynt task key** (no IGA
   request created it) counts as OOB.

**Resolve**
5. `RevokeOutOfBandAccessJob`, run from the Job Control Panel, revokes per the endpoint setting.
6. There is no per-change review screen. Visibility is an Actionable Analytics report.

**Limits**
- Entitlements only; OOB accounts need a separate analytics report.
- **No per-entitlement or per-type exclusion.**
- "Re-create" can fight other tools: an entitlement removed outside Saviynt gets a task to add it
  back.

**Sources:** [[4]](https://forums.saviynt.com/t5/saviynt-knowledge-base/configuring-the-detection-of-out-of-band-access-for-endpoints/ta-p/30450) [[5]](https://forums.saviynt.com/t5/identity-governance/out-of-band-access-detection-and-update-dummy-task-key/td-p/105375) [[6]](https://forums.saviynt.com/t5/identity-governance/query-on-out-of-band-access/m-p/58250) [[7]](https://forums.saviynt.com/t5/identity-governance/exclude-entitlements-from-out-of-band-access-detection/m-p/75678) [[8]](https://forums.saviynt.com/t5/identity-governance/how-to-configuring-the-detection-of-out-of-band-account-for/td-p/109962) [[9]](https://forums.saviynt.com/t5/identity-governance/endpoint-out-of-band-sync/m-p/65492)

### 3.3 SailPoint Identity Security Cloud: Native Change Detection

**Set up**
1. Open the source, then Account Management › **Native Change Detection**, and turn it on.
2. Pick the **operations** to watch: create, update, delete.
3. Pick the **attributes** to watch (AND logic). The default, all entitlement attributes on all
   operations, is required for the workflow templates.
4. Run an aggregation after enabling.
5. Not available for Non-Employee sources. SAML JIT sources need the API.

**Detect**
6. Each aggregation is diffed. One event fires per changed account: **Native Change Account
   Created / Updated / Deleted**, carrying entitlements added and removed and attributes changed.
7. Events fire for correlated **and uncorrelated** accounts, so they overlap with orphans.

**Resolve**
8. No dedicated screen. Remediation is built in **Workflows**:
   - a template **revokes newly added entitlements**;
   - a template emails the source owner a summary;
   - notify and micro-certify patterns are custom workflows.
9. Delete has no template. Audit search shows events such as "Update Native Change Detected".

**Sources:** [[10]](https://documentation.sailpoint.com/saas/help/sources/native_change_detection.html) [[11]](https://developer.sailpoint.com/discuss/t/native-change-detection/2014)

### 3.4 SailPoint IdentityIQ: Native Change Detection

**Set up**
1. On the application, turn on native change detection and choose operations and attributes.
2. Add a **lifecycle event** or a **certification event** of type Native Change.

**Detect**
3. IIQ snapshots account attributes **before** aggregation and compares them **after**.
4. The identity refresh fires the matching events.

**Resolve** (built-in options)
5. Email the manager a description of the changes, or
6. **Generate one approval work item per change.** Rejected items are undone and provisioned back.
7. Or launch a targeted certification (does not need Lifecycle Manager).

**Sources:** [[12]](https://documentation.sailpoint.com/identityiq/help/application_configuration/native_change_detection.html) [[13]](https://documentation.sailpoint.com/identityiq/help/certifications_and_access_reviews/certification_events.html) [[14]](https://documentation.sailpoint.com/identityiq/help/lifecycle_manager/lifecycle_events.html)

### 3.5 Microsoft Entra ID Governance: No Engine

1. Entra *is* the directory, so changes are **logged**, not detected.
2. The **Application role assignment activity** workbook (needs Log Analytics) shows app-role
   changes not made through access packages.
3. Account discovery shows "matched but unassigned" users, closer to orphans.
4. No accept, revert, alert or review.

**Sources:** [[15]](https://learn.microsoft.com/en-us/entra/id-governance/entitlement-management-reports) [[16]](https://learn.microsoft.com/entra/id-governance/identity-governance-applications-existing-users) [[17]](https://techcommunity.microsoft.com/t5/microsoft-entra-blog/you-can-t-govern-what-you-can-t-see-closing-the-identity/ba-p/4507464)

### 3.6 Zluri and Lumos

- **Zluri:** ISPM marketing names "identity drift" and continuous monitoring. No documented setup,
  list or remediation. **Unclear.** [[18]](https://www.zluri.com/products/identity-security-posture-management) [[19]](https://www.zluri.com/access-reviews)
- **Lumos:** content marketing admits console changes are only seen "on its next sync" and pitches
  AI agents for drift. No documented feature. **Unclear.** We do not copy the AI approach (product
  constraint). [[20]](https://www.lumos.com/identity-matters/identity-access-management/how-to-detect-privilege-creep-and-access-sprawl) [[21]](https://www.lumos.com/blog/aws-account-access-manager)

---

## 4. Comparison

### 4.1 Capabilities

| Capability | Okta | Saviynt | SailPoint ISC | SailPoint IIQ | Entra | **akiga** |
|---|---|---|---|---|---|---|
| Detects OOB entitlement changes | Yes (Early Access) | Yes | Yes | Yes | Partial (logs) | **Yes** |
| How | Import diff vs baseline | No IGA task key | Aggregation diff | Before/after snapshot | Audit logs | **Sync diff on the fetch event** |
| Account created / disabled | Yes (unmanaged) | Partial | Yes | Yes | Partial | **Yes** |
| Attribute changes | Unclear | Unclear | Yes, chosen attributes | Yes, chosen attributes | No | **Yes, all or chosen** |
| New entitlement in the app | Unclear | No | Unclear | Unclear | No | **Yes** |
| Dedicated list of changes | Yes, under Import | No (report) | No (audit + events) | Work items | Workbook | **Yes, under Reconciliation** |
| Before → after shown | Partial | No | In event payload | Partial | No | **Yes** |
| Per-change Accept / Revert | Reject later | No | By workflow | Approve / reject | No | **Yes** |
| Per-attribute decision | No | No | No | No | No | **Yes** |
| Justification required | On reject | No | No | Unclear | No | **Always** |
| Bulk resolve | Unclear | Job | Workflow | No | No | **Yes** |
| Revert visible as a task | Log only | No (batch job) | Workflow run | Provisioning | No | **Yes, with status and retry** |
| Reviewers per change type | No | No | Workflow-built | Manager | No | **Yes** |
| Notification | System Log | Unclear | Owner email (template) | Manager email | No | **Bell, owners, manager, teams, users, review email** |
| Per-type on/off | Per app | Per endpoint | Operations × attributes | Operations × attributes | n/a | **Per type, per subject** |
| Per-entitlement exclusion | No | **No** | No | No | n/a | **Not yet** |
| Auto-revert mode | Revocation rules | Yes | Template | No | No | **Not yet** |

### 4.2 Provisioning Tasks vs Out-of-Band, per Vendor

Every vendor keeps a record of what IGA pushes out. They differ in whether an inbound change is a
record of its own, and in how a remediation is tracked.

| Vendor | Outbound record (IGA → app) | Inbound OOB record (app → IGA) | How OOB is told apart | What remediation creates |
|---|---|---|---|---|
| **Okta** | **Dashboard › Tasks**: failed provisioning and assignment errors, with Retry Selected; successful pushes are not listed as tasks [[22]](https://help.okta.com/oie/en-us/content/topics/provisioning/lcm/troubleshooting.htm) | Reconciliation rows under **App › Import › Entitlements** | Import diff against what Okta assigned since the baseline | Reject or a revocation rule removes the access through provisioning; the row shows who decided |
| **Saviynt** | **ARS Pending Tasks**, each with a **task key**, created by requests and jobs and run by the provisioning job (WSRETRY) [[23]](https://forums.saviynt.com/t5/application-access-governance/discontinue-the-pending-task-for-a-application/td-p/38893) [[24]](https://forums.saviynt.com/t5/identity-governance/the-provisioningjob-wsretryjob-does-not-take-pending-tasks/m-p/48484) | None of its own; an analytics report | **The task key itself:** an imported account-entitlement row with no task key is OOB | `RevokeOutOfBandAccessJob` creates revoke tasks; "Re-create" also raises a new access request |
| **SailPoint ISC** | **Account Activity** tab in Search, plus manual provisioning tasks and the Provisioning Activity report [[25]](https://documentation.sailpoint.com/saas/help/provisioning/tracking.html) [[26]](https://developer.sailpoint.com/docs/api/v3/account-activities) | **Native Change** events, seen in audit search | Aggregation diff on watched operations and attributes | A workflow, typically a revoke access request, which then shows as an account activity |
| **SailPoint IIQ** | **Provisioning Transactions** table in the Administrator Console; by default it logs failures only, and a failure is reprocessed through an override work item [[27]](https://documentation.sailpoint.com/identityiq/help/systemadmin/adminconprovtran.html) | Native change **approval work items** | Before and after snapshot around aggregation | A rejected work item is provisioned back through the normal provisioning plan |
| **Entra** | **Provisioning logs** of the provisioning service (Entra ID P1 or P2) [[28]](https://learn.microsoft.com/en-gb/entra/identity/monitoring-health/concept-provisioning-logs) | None; changes are only in audit logs and a workbook | Not told apart beyond the workbook view | Nothing |
| **Zluri, Lumos** | App provisioning, not documented in detail | Not documented | Unclear | Unclear |
| **akiga** | **Provisioning Tasks**, with origin, status and retry | **Out-of-Band Changes**, one record per change with before and after | Sync diff on the fetch event, after each subject's baseline | Revert creates a provisioning task (origin "Out-of-Band Revert"), linked from the change |

**What this shows**

- **Saviynt is the only vendor that defines OOB by the absence of a provisioning task.** It is
  precise, but it is why a skipped baseline job revokes everything: pre-existing access has no task
  key either. We detect by diff instead, and use a pending task or request only as evidence.
- **Okta and SailPoint IIQ give the inbound change a record of its own**, closest to our split.
  Okta's sits under Import; IIQ's is a generic work item without before and after values.
- **SailPoint ISC and Entra have no inbound record.** ISC has events that a workflow must turn into
  something; Entra has logs.
- **Nobody links the two records.** A remediation becomes a normal outbound action, but no vendor
  documents a link from the OOB change to the task that undid it, or a status on the change that
  follows the task. Ours shows Reverting, Reverted and Revert Failed with Retry.

- **Most vendors record outbound work only when it needs attention.** Okta lists failures as Tasks,
  and IIQ logs failures by default. Only ISC's Account Activity and Entra's provisioning logs record
  every push. Our Provisioning Tasks list every task with its status.

**Sources.** The outbound column was checked on 2026-12-15 ([22]–[28] in §9). Saviynt's comes from
its public forum, since its official docs need a login. The OOB columns and the Saviynt task-key
rule are sourced in §3.

---

## 5. What We Built

The prototype treats an OOB change as a reviewable record, the gap no competitor fills.

### 5.1 Setup

- **Where:** Configure › **Out-of-Band Detection** on an application
  (`?tab=provisioning&section=outOfBand`). On the custom-app connector (OutOfBandTest) it sits on the
  **fetch events** instead: Accounts Fetch governs account changes, Entitlements Fetch governs
  entitlement changes.
- **Master switch** per subject, then one switch per change type:

  | Subject | Change type | What counts |
  |---|---|---|
  | Account | Attribute Changed | An attribute on an account is edited in the application |
  | Account | Account Created | An account appears that IGA did not provision |
  | Account | Account Disabled | An active account is disabled in the application |
  | Entitlement | Entitlement Granted | An account gains an entitlement IGA did not assign |
  | Entitlement | Entitlement Revoked | An account loses an entitlement IGA assigned |
  | Entitlement | Entitlement Created | A new entitlement appears in the application |

- **Attributes to Watch:** All mapped attributes (default), or only selected ones from a
  Standard / Custom attribute drawer.
- **Reviewers and notifications** per change type: Application Owner, Entitlement Owner, User
  Manager, Governance Teams, Individual Users. Cells that cannot apply are disabled with the reason
  (a new account has no manager).
- **Authoritative identity sources** are not watched; the section says so.

### 5.2 Detection

- Runs on each sync. A change is **held as Pending**: nothing is undone until someone decides.
- Signals: a Needs Attention line on the application Overview ("n changes were made outside IGA"),
  a bell alert ("Out-of-Band Changes Detected"), and the **Out-of-Band Changes to Review** email to
  named reviewers.

### 5.3 Review

- **List:** Reconciliation › **Out-of-Band Changes (n)** beside Sync History. Columns: Detected At,
  Account (with user identity), Change, Details, Status, Actions. Search, filter by change and status.
- **Reviewer console:** **Work Items** lists the held changes that name the reviewer, resolved in the
  same drawer.
- **Resolve drawer:**
  - **Change Summary** card: the change as a sentence, Show Details for the full record.
  - **What Changed:** before → after (`ValueChange`) per attribute or item.
  - **Impact**, then **Decision**: **Accept** or **Revert**, each with one line on what it does for
    this change type; per-attribute decisions for attribute changes; a required **Justification**
    (up to 1,000 characters).
  - Accepting a created account can link it to a user identity; unlinked, it stays an orphan.
- **Bulk:** select rows, Resolve (n), a decision and justification per row, or Accept / Revert for a
  selection.

### 5.4 Decisions

| Change | Accept | Revert |
|---|---|---|
| Attribute Changed | IGA takes the new value | The application is set back to the old value |
| Account Created | The account is kept, optionally linked | The account is deleted |
| Account Disabled | The account stays disabled | The account is enabled again |
| Entitlement Granted | The account keeps it, IGA records it | The entitlement is removed |
| Entitlement Revoked | The account goes without it | The entitlement is assigned again |
| Entitlement Created | It joins the application's catalog | It is deleted from the application |

### 5.5 Statuses

`Pending` → `Accepted`, or `Pending` → `Reverting` → `Reverted` / `Revert Failed` (Retry).
A revert is a **provisioning task** (origin "Out-of-Band Revert") linked from the change, so the
loop is visible end to end.

---

## 6. Patterns We Took, and From Whom

| Pattern | From | Our version |
|---|---|---|
| Diff list with who decided | Okta Import › Entitlements | Top-level list under Reconciliation, plus Work Items |
| Decision per change, reversal on reject | SailPoint IIQ work items | Accept / Revert drawer; Revert creates a task |
| Justification on decision | Okta "Reject with justification" | Required on every decision |
| Operations × attributes watch-list | SailPoint ISC / IIQ | Per change type, All or chosen attributes |
| Hold by default | Okta accept-and-log, inverted | Held as Pending, nothing undone until decided |

**What we avoided**
- **Saviynt's mass-revoke trap:** no auto-revoke and no task-key rule, so a missing baseline cannot
  revoke existing access.
- **Silent batch jobs:** every revert is a tracked task with status and retry.
- **Reconcile fighting the app:** an accepted change is settled with its decision on record, not
  silently re-queued.
- **Orphan overlap:** orphans keep their own list.

---

## 7. Open Gaps

Ordered by value. None is built.

1. **Auto-revert mode.** A per-application policy of Hold for Review (today), Log Only, or
   Auto-Revert, optionally only for privileged entitlements (Okta's revocation rules). Saviynt's
   "revert and re-create request" is a useful fourth mode: undo, then route through normal approval.
2. **Per-entitlement exclusions.** Skip noisy or harmless entitlements. Saviynt users ask for this
   and it does not exist there.
3. **Visible baseline state.** The data already records when each subject's baseline was set
   (`baselineAt`; nothing before it is flagged), but the UI does not show it. Say "Detection starts
   after the next sync" on first enable, so admins know why the list is empty.
4. **A global list.** Today changes are per application (and per reviewer in Work Items). An admin
   view across applications with app, change type, privileged and status filters.
5. **Account deleted** is not a change type yet (SailPoint watches deletes).
6. **Owner digest of auto-reverts**, once gap 1 exists.

---

## 8. Where to Look

- **Prototype routes** (example `app-salesforce`):
  - Settings: `/iga/directory/applications/app-salesforce?tab=provisioning&section=outOfBand`
  - Changes: `/iga/directory/applications/app-salesforce?tab=reconciliation&section=outOfBand`
  - Reviewer queue: `/iga/reviewer/work-items`
- **Code:** `data/out-of-band.ts`; `components/product/directory/OutOfBandSettings.tsx`,
  `OutOfBandChanges.tsx`, `OutOfBandResolveDrawer.tsx`, `OutOfBandEventDrawer.tsx`.
- **Build spec:** [out-of-band-detection-handoff.md](../handoffs/out-of-band-detection-handoff.md). Written
  2026-12-07; the drawer has since moved to one Accept / Revert vocabulary and a Change Summary card.
- **Full vendor sources:**
  [competitor-nested-entitlements-and-out-of-band.md](competitor-nested-entitlements-and-out-of-band.md).

---

## 9. References

[1]–[21] accessed 2026-12-09; [22]–[28] accessed 2026-12-15.

**Okta Identity Governance**

1. [Okta: About identity reconciliation](https://help.okta.com/oie/en-us/content/topics/identity-governance/reconciliation/about-reconciliation.htm)
2. [Okta: Review entitlements](https://help.okta.com/oie/en-us/content/topics/identity-governance/reconciliation/review-entitlements.htm)
3. [Okta: What's new in Okta Identity Governance](https://support.okta.com/help/s/article/what-s-new-in-okta-identity-governance)

**Saviynt (public knowledge base and forum; official docs need a login)**

4. [Saviynt KB: Configuring the detection of out-of-band access for endpoints](https://forums.saviynt.com/t5/saviynt-knowledge-base/configuring-the-detection-of-out-of-band-access-for-endpoints/ta-p/30450)
5. [Saviynt forum: Out-of-band access detection and dummy task key](https://forums.saviynt.com/t5/identity-governance/out-of-band-access-detection-and-update-dummy-task-key/td-p/105375)
6. [Saviynt forum: Query on out-of-band access](https://forums.saviynt.com/t5/identity-governance/query-on-out-of-band-access/m-p/58250)
7. [Saviynt forum: Exclude entitlements from out-of-band access detection](https://forums.saviynt.com/t5/identity-governance/exclude-entitlements-from-out-of-band-access-detection/m-p/75678)
8. [Saviynt forum: Configuring detection of out-of-band accounts](https://forums.saviynt.com/t5/identity-governance/how-to-configuring-the-detection-of-out-of-band-account-for/td-p/109962)
9. [Saviynt forum: Endpoint out-of-band sync](https://forums.saviynt.com/t5/identity-governance/endpoint-out-of-band-sync/m-p/65492)

**SailPoint Identity Security Cloud**

10. [SailPoint ISC: Managing Native Change Detection](https://documentation.sailpoint.com/saas/help/sources/native_change_detection.html)
11. [SailPoint Developer Community: Native Change Detection](https://developer.sailpoint.com/discuss/t/native-change-detection/2014)

**SailPoint IdentityIQ**

12. [SailPoint IIQ: Native change detection](https://documentation.sailpoint.com/identityiq/help/application_configuration/native_change_detection.html)
13. [SailPoint IIQ: Certification events](https://documentation.sailpoint.com/identityiq/help/certifications_and_access_reviews/certification_events.html)
14. [SailPoint IIQ: Lifecycle events](https://documentation.sailpoint.com/identityiq/help/lifecycle_manager/lifecycle_events.html)

**Microsoft Entra ID Governance**

15. [Microsoft Learn: Entitlement management reports](https://learn.microsoft.com/en-us/entra/id-governance/entitlement-management-reports)
16. [Microsoft Learn: Govern an application's existing users](https://learn.microsoft.com/entra/id-governance/identity-governance-applications-existing-users)
17. [Microsoft Entra blog: You can't govern what you can't see](https://techcommunity.microsoft.com/t5/microsoft-entra-blog/you-can-t-govern-what-you-can-t-see-closing-the-identity/ba-p/4507464)

**Zluri (marketing pages only)**

18. [Zluri: Identity Security Posture Management](https://www.zluri.com/products/identity-security-posture-management)
19. [Zluri: Access reviews](https://www.zluri.com/access-reviews)

**Lumos (marketing pages only)**

20. [Lumos: How to detect privilege creep and access sprawl](https://www.lumos.com/identity-matters/identity-access-management/how-to-detect-privilege-creep-and-access-sprawl)
21. [Lumos: AWS Account Access Manager](https://www.lumos.com/blog/aws-account-access-manager)

**Outbound records (§4.2, accessed 2026-12-15)**

22. [Okta: Troubleshoot provisioning](https://help.okta.com/oie/en-us/content/topics/provisioning/lcm/troubleshooting.htm)
23. [Saviynt forum: Discontinue the pending task for an application](https://forums.saviynt.com/t5/application-access-governance/discontinue-the-pending-task-for-a-application/td-p/38893)
24. [Saviynt forum: The provisioning job (WSRETRY) does not take pending tasks](https://forums.saviynt.com/t5/identity-governance/the-provisioningjob-wsretryjob-does-not-take-pending-tasks/m-p/48484)
25. [SailPoint ISC: Tracking provisioning](https://documentation.sailpoint.com/saas/help/provisioning/tracking.html)
26. [SailPoint Developer: Account Activities API](https://developer.sailpoint.com/docs/api/v3/account-activities)
27. [SailPoint IIQ: Manage provisioning transaction results](https://documentation.sailpoint.com/identityiq/help/systemadmin/adminconprovtran.html)
28. [Microsoft Learn: What are the Microsoft Entra user provisioning logs?](https://learn.microsoft.com/en-gb/entra/identity/monitoring-health/concept-provisioning-logs)
