# Inbound Changes: Persona Audit and Competitor Gaps

Audit of the Inbound Changes feature (formerly Out-of-Band Detection) as built on 2026-12-15, walked
as four personas. It builds on [out-of-band-detection.md](./out-of-band-detection.md) (feature design and
first competitor pass) and the O1–O11 findings in
[new-features-audit-2026-12.md](./new-features-audit-2026-12.md). It does not repeat them.

Walked on OutOfBandTest (`app-oob-test`), the application where review is set on the inbound
connections, plus the reviewer queue at `/iga/reviewer/work-items`.

---

## 1. Summary

**What is strong.** One record per change, with before and after values, a single Accept or Revert,
justification, bulk decisions with Submit & Next, and a revert that becomes a tracked provisioning
task with retry. The setup now reads simply: one Review Inbound Changes switch, then a table of change
types with Requires Review and Reviewers. No competitor puts all of this in one place.

**What breaks trust.** Four things a real customer would hit in the first week:

1. **Owners and managers are named as reviewers but get no queue** (A1). Only teams and named users
   see Work Items. 6 of the 13 pending changes on OutOfBandTest appear in no reviewer's queue.
2. **High-risk access is shown without its risk** (A3). bob.smith gaining Tenant Admin (risk 90)
   reads exactly like a low-risk change. The risk score is computed but never displayed.
3. **One switch can accept everything** (A2). Stop Reviewing, or unticking Requires Review on a type,
   accepts every pending change of those types, privileged grants included, with no risk filter.
4. **Revert is offered when it cannot run** (A4). If the application has no outbound connection for
   the undo (for example Account Delete), the reviewer can still choose Revert. The task then fails.

**The biggest product gaps against competitors:** conditional auto-approval (by risk, or when an
approved request explains the change), reminders and escalation for pending reviews, a hand-off of
accepted access into the next certification campaign, and a list across applications.

---

## 2. Personas

| Persona | Goal | Where they work |
|---|---|---|
| **Priya, IGA Administrator** | Turn detection on safely, route reviews to the right people, keep the backlog near zero | Configure › Manage Connections, Reconciliation › Review Inbound Changes |
| **Henry, Application Owner** | Decide quickly whether a change made by his team should stay | Email, Work Items, the review drawer |
| **Governance Team Reviewer** | Clear a queue of changes across many applications | Work Items |
| **Maya, Auditor** | Prove every change made outside IGA was seen, decided and justified | Reports, the decided change, exports |

---

## 3. Findings

Severity: **High** breaks the job or trust, **Medium** costs time or causes errors, **Low** polish.

### 3.1 Priya, IGA Administrator: setting up

| # | Sev | Finding | Suggested direction |
|---|---|---|---|
| A2 | High | **Bulk auto-accept with no guard.** Stop Reviewing, or turning off Requires Review for a type, accepts every pending change of those types. The dialog says how many, but not which, and not how many are privileged. | Show the count by risk ("3 high-risk grants among them"). Offer to keep pending changes pending, and only auto-accept new ones. |
| A5 | High | **Auto-approval is all or nothing per change type.** A type either always waits for review or is always accepted. Admins cannot say "accept grants when an approved request explains them" or "review only high-risk entitlements". The evidence is already computed (`oobContext`: IGA record, risk, SoD). | Add conditions to Requires Review: **Always**, **Only When Unexplained** (no matching request or task), **Only for High Risk** (risk at or above a threshold, or any SoD hit). |
| A6 | Medium | **Reviewers and notifications are the same list.** Whoever is told about a change is also its reviewer. A security team that wants to be informed, but not to decide, cannot be added. | Split the drawer column into Reviewers and Notify, or add an FYI role. |
| A7 | Medium | **Two setup surfaces.** OutOfBandTest sets review on the inbound connections; every other application still uses the older Configure › Inbound Change Detection page, with different words and layout. The list button also changes name: "Approval Settings" here, "Manage Approval for Inbound Changes" on the Inbound heading. | Move every application to the connection-level setup, and use one name for the drawer everywhere. |
| A8 | Medium | **No baseline in the interface.** The data records when each subject's baseline was set (`baselineAt`) but the screen never says "Detection starts after the next sync" or when it started. Admins will not know why the list is empty, or why old access is not flagged. | Show "Watching since Aug 1, 2026 · 1:38 AM" on the connection, and a first-run note. |
| A9 | Medium | **No exclusions.** Break-glass accounts, service accounts or noisy entitlements cannot be skipped. Saviynt users ask for this and it does not exist there either. | Add Excluded Accounts and Excluded Entitlements to the approval drawer. |
| A10 | Low | **Account Deleted is not a change type.** An account removed in the application is not detected. SailPoint watches deletes. | Add it, with Revert meaning re-create. |

### 3.2 Henry, Application Owner: reviewing

| # | Sev | Finding | Suggested direction |
|---|---|---|---|
| A1 | High | **Role reviewers get no queue.** Work Items lists a change only when its type names a governance team or a specific user. Application Owner, Entitlement Owner and User Manager are offered as reviewers but never see the change anywhere they work. Only an administrator on the Reconciliation tab can act. | Resolve the role to people (the application's owners, the entitlement's owners, the account's manager) and put the change in their Work Items. |
| A11 | High | **Work Items is not filtered to the signed-in reviewer.** The page says "Decisions assigned to you", but it lists every change that names any team or user. | Filter to changes whose reviewers include the current person, directly or through a team. |
| A3 | High | **Risk is invisible.** The review drawer shows SoD policies and identity status, but not the entitlement's risk score, and not which IGA features read a changed attribute (`attributeUses`). Both are computed in `oobContext` and dropped. A risk-90 Tenant Admin grant looks like any other. | Show a RiskScoreChip in the summary and the list, and an "Used by: Birthright rules, approval routing" row for attribute changes. |
| A4 | High | **Revert is offered when it cannot run.** `revertReadiness` knows whether the outbound connection for each undo exists, but no screen uses it. | Disable Revert with the reason ("Account Delete is not configured"), and offer Accept or Mark as Done Manually instead. |
| A12 | Medium | **No due date, reminder or escalation.** A pending change has no age shown and no SLA. Nothing reminds Henry, and nothing escalates when he does not act. | Show the age in the list ("Pending 6 days"), and add reminder and escalation settings to the approval drawer. |
| A13 | Medium | **Decisions are made by the wrong person.** Every decision is recorded as made by the administrator, whoever signed in. In the prototype this is one fixed name, but the audit trail must carry the real reviewer. | Record the signed-in person, and the role or team that made them a reviewer. |
| A14 | Medium | **Accepting has no follow-up.** An accepted grant joins IGA as if it had been requested, but it is never flagged for review again. SailPoint's model is to send it to a short certification. | Tag accepted inbound access, and include it in the next access review for that application, or offer Accept and Certify Later. |
| A15 | Low | **Wording still differs.** Work Items still writes "lost Auditor" where the drawer says "had entitlement Auditor revoked". | Share one sentence builder between the drawer, Work Items and the email. |

### 3.3 Governance Team Reviewer: clearing a queue

| # | Sev | Finding | Suggested direction |
|---|---|---|---|
| A16 | Medium | **No bulk action in Work Items.** The application list supports bulk Resolve, but the cross-application queue does not, so a reviewer opens 30 drawers one by one. | Add selection and the same bulk drawer, grouped by application. |
| A17 | Medium | **No list across applications for administrators.** Changes live per application. Priya cannot see "everything pending this week, by risk" without opening each application. | Add an Inbound Changes page under Governance, with application, change type, risk and status filters. |
| A18 | Low | **Repeat changes are not linked.** If an entitlement is reverted and granted again in the application next week, it is a fresh change with no history. Repeated bypassing is the strongest signal of a process problem. | Show "Reverted 2 times before" on the change, and count repeat changes per application. |

### 3.4 Maya, Auditor: proving it

| # | Sev | Finding | Suggested direction |
|---|---|---|---|
| A19 | Medium | **No export.** Neither the Reconciliation list nor Work Items can be downloaded, and there is no report of inbound decisions. | Add Export to the list, and an Inbound Changes report in Reports with decision, justification, reviewer and task outcome. |
| A20 | Medium | **Automatic acceptance is thin evidence.** An auto-accepted change records "Auto" and a generated justification, but not which setting accepted it, or who set it and when. | Store the policy version: "Accepted by Review Inbound Changes, set by Aman Kumar on Dec 15, 2026". |
| A21 | Low | **Decisions cannot be reopened.** A wrong Accept cannot be reversed from the change. The only path is a new request or revocation, which loses the link. | Allow Reopen within a window, keeping both decisions in the history. |

---

## 4. Competitors

See [out-of-band-detection.md §3–§4](./out-of-band-detection.md) for Okta, Saviynt, SailPoint ISC and
IIQ, Entra, Zluri and Lumos. Section 4.1 below adds the vendors that were not yet covered.

### 4.1 Vendors Added in This Pass

Public docs only, checked 2026-12-15. "Not documented" means no public source was found. One
Identity's support portal blocks automated fetches, so its row rests on excerpts from its official pages.

| Capability | Omada | One Identity | ConductorOne | Veza | Ping (AIC / IDM) | Oracle Access Gov. | RSA G&L |
|---|---|---|---|---|---|---|---|
| Detects inbound changes | Yes: no desired state means **Not Approved** | Partial: removed memberships kept as **outstanding** | Yes: **Grant Found** trigger, filtered by grant origin | Indirect: alert when a saved query's results change | Partial: reconciliation situations; account events | Partial: **reconciled (direct) permissions**, unmatched accounts | Yes: **Unauthorized Change Detection** rule |
| Response | Survey, or revoke | Publish back, or delete | Automation: notify, campaign, revoke, wait | Webhook, Jira, ServiceNow, email | One action per situation: Report, Ignore, Delete, Async, Exception | Campaign or event review; remove the account | Raises a violation |
| Evidence matching | Desired state | Not documented | Origin "C1 ticket workflow" | Not documented | Not documented | Policy-granted access excluded | The latest change request |
| Auto-approve or risk | Not documented | Not documented | Conditions on steps | Severity H / M / L | Not documented | **Auto-approve low-risk tasks** | Not documented |
| Exclusions | Technical accounts | Not documented | Excluded entitlements on revoke | Query scope | Per situation | Global exclusions, policy grants | Not documented |

**Per vendor**

- **Omada.** Access that exists only in the target system is classed Not Approved and shows in the
  Compliance Workbench and its reports. Orphan accounts go to an account ownership survey.
  ([compliance](https://documentation.omadaidentity.com/docs/theoretical-overview/RoPE/rope-guide-compliance/),
  [unresolved identity](https://documentation.omadaidentity.com/docs/theoretical-overview/RoPE/identities/unresolved-identity/))
- **One Identity Manager.** An inherited membership removed in the target stays in the database
  marked outstanding. An admin then publishes it back or deletes it.
  ([sync guide](https://support.oneidentity.com/technical-documents/identity-manager/9.1/target-system-synchronization-reference-guide/37))
- **ConductorOne.** Grant Found and Grant Deleted triggers can filter on grant origin: made through a
  ConductorOne ticket, or directly in the application. Automations can notify, start a campaign, wait
  for a set time, then revoke, with excluded entitlements.
  ([triggers](https://www.c1.ai/docs/product/admin/automations-triggers-reference.md),
  [steps](https://c1.ai/docs/product/admin/automations-steps-reference))
- **Veza.** Has no inbound-change feature. Alert rules on saved queries carry the previous and changed
  results, with a severity, to a webhook or ticketing tool.
  ([rules and alerts](https://docs.veza.com/4yItIzMvkpAvMVFAamTf/features/insights/rules-and-alerts))
- **Ping.** PingIDM gives each reconciled object a situation with a configurable action, for example
  an account with no source can be set to Ignore, Report or Exception. AIC events start a
  certification or workflow.
  ([situations](https://docs.pingidentity.com/pingidm/8/synchronization-guide/chap-situations-actions.html),
  [event certification](https://docs.pingidentity.com/pingoneaic/identity-governance/administration/event-certification-preface.html))
- **Oracle Access Governance.** Campaigns can review permissions provisioned directly in the
  application, leaving out policy-granted access. Event reviews set the reviewer and duration per
  event type, and can auto-approve low-risk tasks. Unmatched accounts can be removed, and the list
  exports to CSV.
  ([reconciled permissions](https://docs.oracle.com/en/cloud/paas/access-governance/nrcnp/index.html),
  [event reviews](https://docs.oracle.com/en/cloud/paas/access-governance/agebr),
  [unmatched accounts](https://docs.oracle.com/en/cloud/paas/access-governance/unzcg/index.html))
- **RSA Governance & Lifecycle.** Its rule fires when no approved change request explains a change.
  A known flaw: it checks only the latest request, so a later removal request flagged an approved add.
  ([KB](https://community.rsa.com/s/article/Unauthorized-change-rule-triggered-although-change-request-for-add-access-has-passed-approval-phase-in-RSA-Identity-Governance-Lifecycle-7-0-2))
- **Opal, Pathlock.** Nothing documented.

### 4.2 Patterns Across All Vendors

| Pattern | Who does it | Us |
|---|---|---|
| Auto-approve by condition | Oracle (low-risk), ConductorOne (step conditions), Okta (revoke rules) | Per change type only (A5) |
| Only flag what no request explains | RSA (latest request only), Saviynt (no task key), ConductorOne (grant origin) | Evidence shown, not used to route (A5) |
| Reminders and escalation on pending reviews | **Nobody documents it.** ConductorOne's wait-then-revoke is the closest | Missing (A12): a chance to lead |
| Review inside a certification campaign | Oracle, ConductorOne, Ping, SailPoint IIQ, Okta | Missing (A14) |
| Orphan account tie-in | Omada, Oracle, Okta, SailPoint ISC | Accepted accounts become orphans; no survey |
| Export and audit reports | Oracle (CSV), Omada, Okta, Saviynt | Missing (A19) |
| Exclusions | Oracle, ConductorOne, Omada (technical accounts) | Missing (A9) |

### 4.3 Worth Adopting

1. **Grant origin on every assignment** (ConductorOne): IGA-made or direct, usable in filters, rules
   and reports. It also makes A14 and A18 simple.
2. **A grace window** (ConductorOne): notify, wait N days, then apply a default (revert or accept) if
   nobody decides. This is the lightweight SLA nobody else has (A12).
3. **Match the request precisely** (RSA's lesson): match the same identity, entitlement and
   operation, at or before the detection time. Never use just the latest request.
4. **Auto-approve low risk** (Oracle), keyed to the entitlement risk score we already hold (A5).
5. **Leave policy-granted access out** (Oracle), so birthright changes do not create noise.
6. **An explicit Ignore** per change type (PingIDM): record it, do not review it, do not notify.

---

## 5. Recommended Order

1. **Fix what breaks trust:** A1 (role reviewers get a queue), A11 (filter Work Items), A3 (show risk),
   A4 (block Revert that cannot run). All four use data that already exists.
2. **Make the safety net safe:** A2 (risk-aware bulk auto-accept) and A5 (conditional review). RSA and
   Saviynt flag only unexplained changes but cannot review them; Oracle auto-approves low risk but has
   no inbound record. Doing both on one reviewable record would be new.
3. **Close the governance loop:** A12 (reminders, escalation and a grace window, which no vendor
   documents), A14 (accepted access into certification), A19 and A20 (export and policy evidence).
4. **Scale:** A17 (cross-application list), A16 (bulk in Work Items), A9 (exclusions), A18 (repeats).
