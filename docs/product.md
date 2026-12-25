# Product

What the product is, the words it uses, and the rules it follows. Read this before changing what a screen says or does.
Who uses it is in [personas.md](personas.md). What is hidden or waiting is in [status.md](status.md). If this file and the product disagree, say so and ask; do not pick one silently.

## What It Is

An identity governance product. It answers four questions about every application a company connects:

1. Who has access, and how did they get it?
2. Should they still have it?
3. Who approved it, and who answers for it?
4. Can we prove all of that to an auditor?

**Who buys it.** Medium to large organizations in many industries: banking and finance, healthcare, SaaS, large
enterprises, government and education, in several countries. Vary examples: a hospital's patient records, a university's
grading system, a software team's source control, a payroll system. Do not make every example a bank.

**Where it runs.** Some customers run it on their own servers with no internet. A core task must not depend on an
outside service, a hosted font or image, or a link to a web page. Offer a file (CSV upload, download) beside a live
connection.

**What it does not do**

| Not in the product | Instead |
|---|---|
| AI or language models of any kind | Fixed rules, templates and counts that can be explained (ADR-0083) |
| Recording administrator sessions or storing shared passwords | Emergency Access only grants access for a limited time |
| Customer or consumer sign-up | The people governed are staff and external workers |
| Real connections, in this repo | It is a prototype. Sync, provisioning and email are simulated and data stays in the browser |

## Words to Use

### Things

| Use in the UI | Means | Do not use |
|---|---|---|
| **User identity** | The one record of a person. Everything else about them links to it | User, account, people or everyone, when you mean the record |
| **Internal Identities** / **External Identities** | On the payroll / not on it: contractors, vendors, partners, auditors | Workforce, employees list, guests |
| **App account** | One login in one application. A user identity can have many | User, login, a loose "account" outside an application's own page |
| **Orphan account** | An app account not linked to any user identity | Unowned account, account with no owner. An owner is something else |
| **Application** | A system whose access is governed | App (except in "app account"), target, resource |
| **Entitlement** | One piece of access inside one application | Permission, privilege, right, grant (as a noun) |
| **Technical role** | A bundle of entitlements, from one or more applications | Access profile, IT role |
| **Business role** | The access a job needs: technical roles, plus entitlements added directly | Job role, position |
| **IAM group** | A group of accounts that exists in an application | Team |
| **Governance team** | People who review or own access together | Governance group |
| **Baseline access** | The entitlements an application is expected to grant. A reference; it blocks nothing | Birthright |
| **Resource** | Whatever a review decides on: an entitlement, a role, an account | Item |
| **Provisioning task** | One change to make in one application | Ticket, job, work item |
| **Sponsor** | The internal person who answers for an external identity | Owner, host |

### Features

| Use in the UI | Means | Do not use |
|---|---|---|
| **Access Certification** | A review of existing access by the people who answer for it. One of them is a certification | Recertification, attestation, campaign |
| **Access Request** | Someone asks for access and it is approved or rejected | Ticket, order |
| **SoD policy**, **SoD policy violation** | A rule on access nobody should hold together; a person who holds it anyway. Spell out "separation of duties" at first use for employees | Toxic combination, segregation, conflict (as the name of the record) |
| **Birthright policy** | Access given automatically, with no request | Default access, auto-assign |
| **Emergency Access** | Strong access for a few hours in an urgent situation | Break-glass, firefighter |
| **Out-of-band change** | A change made directly in an application and found on a sync | Drift, inbound change |
| **Provisioning Policy** | Who does manual tasks and who reviews out-of-band changes | Fulfillment policy, detection policy |
| **Reconciliation** | Comparing an application with our records through its connection | Import (that is a CSV file) |

### Actions

| Situation | Buttons |
|---|---|
| Access request | **Approve**, **Reject**, **Cancel Request**. Administrators also have **Force Approve**, **Reassign**, **Escalate** |
| Certification | **Approve**, **Conditional Approve**, **Reject**, **Reassign**. Not Certify or Keep |
| Orphan account | **Link User Identity**, **Ignore**, **Delete Account** |
| SoD policy violation | **Revoke Access**, **Accept Risk** |
| Out-of-band change | **Accept**, **Revert** |
| Unused license | **Reclaim**, **Dismiss** |
| External onboarding | **Approve**, **Reject**, **Withdraw Request** |

"Provision" is the word for making an approved change in an application, mostly in status labels and on admin pages. Tell
an employee "You will get access", not "Access will be provisioned".

### Naming the product

- Code, routes and internal docs may say "IGA". Product copy and emails may not (see `design.md`).
- Say what happened without naming a place: "changes made directly in the application". If you must name the product, it
  is **the platform** in a sentence and **miniOrange** in a subject line, heading or sign-off.
- A role is never shown with an application name or logo, because it can span several. An entitlement always shows its
  application.

## How the Parts Relate

```
User identity ── has ──▶ App accounts ── in ──▶ Application
      │                      └── hold ──▶ Entitlements ◀── belong to ── Application
      └── has ──▶ Business roles ── contain ──▶ Technical roles ── contain ──▶ Entitlements
```

- **One entitlement can reach a person several ways** at once: directly, through a technical role, through a business
  role, or from a parent entitlement. Always show how. Removing one path does not remove the access while another remains.
- **An app account holds only its own application's entitlements.**
- **Owners are people.** Applications, entitlements, roles and SoD policies have owners. Governance teams have reviewers
  and can own applications, entitlements and roles. Show an owner as a name and email, never an ID.
- **An application is one of two kinds.** Connected: it has Configure and Reconciliation, and automatic tasks are
  possible. Not connected: its accounts and entitlements are kept by hand or by CSV, and every task is manual.
- **An identity source** (the HR system or directory that people come from) has no out-of-band changes. A change there is
  where the truth starts.
- **Entitlements can be linked** inside one application, if Linked Entitlements is on: a parent gives its children; a
  prerequisite must be held first; paired entitlements are assigned and removed together.
- **Peer groups** are people with the same department, location, job title or employee type. An entitlement few peers hold
  is an outlier. Groups with fewer than 5 people are flagged and do not count toward risk.

### What Starts What

| When this happens | It leads to |
|---|---|
| A person joins, changes job or leaves | A workflow runs: birthright access, changes, removal. Each change is a provisioning task |
| An employee requests access | SoD check, then the approval policy, then provisioning tasks |
| A certification closes | Rejected access is removed, through provisioning tasks |
| A sync finds a change nobody made here | An out-of-band change waits for a reviewer |
| A sync finds an account it cannot match | An orphan account |
| A person holds access an SoD policy forbids | An SoD policy violation, with one assigned reviewer |
| An inactivity policy matches a license | A reclaim candidate |

## Navigation

`registries/product/navigation.json` holds the menu, labels, order and routes, and the app loads it. Change the menu
there, not in code. `registries/product/attributes.json` holds the identity attributes used in rules, and is loaded too.

- There are three working views: **Admin**, **Reviewer** and **End User**. A person switches at the top right.
- Stay within three levels: section, list, detail. Related records are tabs on the detail page, not deeper menus.
- A menu group's name opens its own page; its arrow opens the list.
- CSV imports are reviewed on one list at `/iga/imports`. It has no menu entry; pages that import link to it.

## Who Can Do What

"Own" means their own records, "team" their direct reports, "owned" what they are the owner of, "assigned" what was given
to them. An empty cell means no.

| Action | Employee | Manager or reviewer | Owner | Auditor | Administrator |
|---|---|---|---|---|---|
| Request access | own, others if allowed | own, others if allowed | own, others if allowed | own | own, others if allowed |
| Approve or reject a request | | assigned | assigned | | all, as Force Approve |
| Decide in a certification | | assigned | assigned | | assigned |
| Create and launch certifications | | | | | all |
| Assign a reviewer to an SoD violation | | | | | all |
| Resolve an SoD violation | | assigned | assigned | | assigned |
| Review out-of-band changes | | assigned | assigned | | all |
| Complete a manual provisioning task | | assigned | assigned | | all |
| Onboard an external person | if the identity type allows | if allowed | if allowed | | all |
| Approve an external person | | those they sponsor | those they sponsor | | all |
| Manage applications, entitlements, roles | | | view owned | view | all |
| Manage policies, workflows, settings | | | | view policies | all |
| See reports and audit logs, export | | | | all | all |

**This is the intended model, not a security layer.** The prototype's login only guards the site; it gives no role. Every person in the Admin view sees
the whole Admin menu, and the `personas` lists in `navigation.json` are not enforced yet. Auditors and owners have no
view of their own.

In the UI:

1. If a person can never do something, hide it. If they could but not right now, disable it and say why.
2. Limit the data, not just the buttons. A manager's list holds only their team; do not load everything and hide rows.
3. An auditor gets no button that changes anything. Design that as a real state.

## Business Rules

IDs stay fixed. Code, decisions and handoffs refer to them. **Not built** means the rule is agreed but the prototype does
not do it: respect it in new designs, and do not claim the product already does it.

### Requests and approval

| ID | Rule |
|---|---|
| BR-APPROVAL-001 | The approval policy decides who approves and in what order. A level can go to the manager of the person or of the requester, an owner, a governance team, one named person, or the last approver's manager. Show every level and which one is current. |
| BR-APPROVAL-002 | Every level has a time limit. When it ends, the policy does one of three things: Auto Approve, Auto Reject (the default), or a separate SLA Breached path. Show which one will happen. An administrator can also escalate a level to the approvers' managers. |
| BR-APPROVAL-003 | Nobody approves their own request. **Not built.** |
| BR-RISK-002 | Approvers see risk and SoD violations before they decide. |
| BR-DURATION-001 | Access is permanent or ends on a date. Access that ends within 30 days is shown as ending soon and can be extended. Extending is a new request. An external person's end date is different: their sponsor or an administrator changes it directly, up to the identity type's maximum counted from the first day. High-risk access should default to an end date (**not built**). |

- A request is for applications, entitlements or technical roles, never a mix, and can hold many of them. **Each is
  decided and provisioned separately**, so one request can end partly done.
- Requesting needs a justification. So does the approver's decision, at least 10 characters. An undecided request expires
  after 60 days.
- System Settings decides what can be requested, how many at once, and who may request for others.

### Separation of duties

| ID | Rule |
|---|---|
| BR-SOD-001 | A request that would break an SoD policy **warns and does not block**. Name the policy and both sides, and suggest the fewest things to take out. The approver sees the same warning. A blocking setting does not exist yet. |
| BR-SOD-002 | Access that already breaks an active policy is a violation, whoever granted it. |
| BR-SOD-003 | Accepting the risk needs a justification and usually an end date. When it ends, the violation counts in full again. |
| BR-SOD-PARTIES | A violation shows three parties only: the system, the user who violated the policy, and the reviewer. Never show a separate risk approver. |

- A rule is built from entitlements and technical roles joined by AND and OR. Business roles are not allowed, because they
  hide which access clashes.
- Once a policy is active, changing its rule creates a new version. The old one is kept, so an auditor can see what was
  checked on a given day.
- The reviewer removes access, accepts the risk, or both, then previews and submits. Each needs a reason of at least 10
  words. A removal can fail in the application; show that and offer a retry.

### Certification

| ID | Rule |
|---|---|
| BR-CERT-001 | The type decides the reviewer: User Manager, Entitlement Owner, Application Owner, Role Owner, Orphan Account or Custom. Access with no owner goes to a fallback reviewer, who must be named before launch. |
| BR-CERT-002 | Rejected access is removed. The default for access nobody reviewed in time is also **remove**. The administrator can choose keep or suspend. |
| BR-CERT-003 | Nobody certifies their own access. **Not built.** |
| BR-CERT-004 | Access is decided where it is granted. A role, an account, a direct entitlement and a license each get one decision. An entitlement that only a role gives follows the role, and shows no decision of its own. |
| BR-CERT-005 | Rejecting an account also removes the entitlements and licenses assigned to it. |
| BR-CERT-006 | A rejected account stays while a role that was not rejected still needs it. Say so before the decision is saved, and again in the outcome. |

- Reject always needs a justification.
- Conditional Approve keeps the access until a date. It and bulk decisions appear only if the administrator turned them
  on for that certification. A review can be extended once, if allowed.
- Micro Certification collects the day's events and starts a small certification at a set time.

### Ownership, applications and accounts

| ID | Rule |
|---|---|
| BR-OWNERSHIP-001 | Every application, entitlement and role should have an owner. Show a missing one as a warning ("No Owner"); do not block the page. |
| BR-OWNERSHIP-002 | Changing an owner keeps the history and moves their open approvals. **Not built.** |
| BR-ACCOUNT | An app account has no Manager and no Status anywhere: no column, chip, filter or field. The manager belongs to the user identity. |
| BR-ACCOUNT | An application with no connection has no Configure or Reconciliation tab, no sync findings, and "Last Synced" reads "Not Connected". The check is `applicationShowsConfigure` in `data/application-setup.ts`. |
| BR-ASSIGNMENT-001 | How access was assigned uses one list: Direct Assignment, Access Request, Birthright, CSV Import, Technical Role, Business Role, Parent Entitlement, Out-of-Band. If there are several, name the first and count the rest. A role is never Out-of-Band. |

### Provisioning and out-of-band changes

One Provisioning Policy covers both directions of a change (PDR-0017).

| ID | Rule |
|---|---|
| BR-APPPOLICY-001 | An application follows Provisioning Policies or the Default Policy. Its only setting of its own is which out-of-band changes are detected. |
| BR-FULFILLMENT-001 | An application follows one policy for out-of-band change verification and one for manual task fulfillment, the same or different. Changing one leaves the other. Applies To on a policy says which. An operation with nobody assigned goes to whoever the Default Policy names. Say who that is. |
| BR-FULFILLMENT-002 | The Default Policy is always active, cannot be deleted, and always has someone for every operation. |
| BR-FULFILLMENT-003 | Everyone assigned gets the task; the first to finish closes it. An entitlement owner can be assigned only to work on entitlements. |
| BR-OUTOFBAND-001 | A draft or inactive policy does nothing. Its applications follow the Default Policy. |
| BR-OUTOFBAND-002 | Changing a policy never accepts a change that is already waiting. |
| BR-OUTOFBAND-003 | Every out-of-band change is held for review by default (All Changes). An application can detect only some kinds of change or account attributes, or turn detection off after a confirmation. The rest are accepted at the next sync. Neither is confirmed yet (PDR-0022). |
| BR-OUTOFBAND-004 | A policy names one set of reviewers for every kind of change. If more than one person could act, someone claims the change first. Administrators can always decide. |
| BR-OUTOFBAND-005 | Accepting updates our record. Reverting changes the application back, which is a provisioning task and can fail. |
| BR-OUTOFBAND-006 | Each change found also shows as a provisioning task that is already Provisioned, with a chip for In Review or Reviewed. |

- A Provisioning Policy says who does the work. An approval policy says who allows it. Never mix the two on one screen.
- Completing a manual task by hand can require evidence, such as a screenshot. That is a system setting.

### Joining, moving, leaving

| ID | Rule |
|---|---|
| BR-LIFECYCLE-001 | A joiner gets birthright access without a request. |
| BR-LIFECYCLE-002 | A mover gets the new job's access and loses the old. Show both before it happens. |
| BR-LIFECYCLE-003 | A leaver loses all access by their last day. Anything left is a finding. |

- Workflows do this work, on a joiner, mover or leaver event. Each has versions and only one is active.
- **External identities have no HR record, so nothing announces that they left.** Each needs a sponsor and an end date.
  Show access that is still live after that date first.
- The identity type sets the default and longest access, who may onboard, and the form they fill in. The sponsor approves
  before access starts.

### Emergency access

| ID | Rule |
|---|---|
| BR-EMERGENCY-001 | Always limited in hours and never permanent. Each profile sets the maximum hours, a wait between uses, requests per day, people at once, and the days and hours it can be requested. |
| BR-EMERGENCY-002 | Every use is reviewed afterwards. **Not built.** |

- Today only the administrator's setup is built. Employees have no screen to request it.

### Licenses

| ID | Rule |
|---|---|
| BR-LICENSE-001 | A license is unused when its holder has not signed in for the days an active inactivity policy sets. If several policies match, use the one with the fewest days. |
| BR-LICENSE-002 | Finding one only flags it. Reclaim and Dismiss are decisions and need a justification. |
| BR-LICENSE-003 | A dismissed license is skipped until its end date, or until someone restores it. |

### Role mining

Mining suggests technical roles from access people already share. It is fixed counting, so every suggestion can say why.
Show what would change, SoD clashes and similar existing roles before the role is created. A new role needs an owner.
Rejecting a suggestion needs a reason, and nobody loses access.

## Risk Score

One scale for entitlements, roles, applications, requests and people. Always show it with `RiskScoreChip`.

| Score | Level | Color |
|---|---|---|
| 75 to 100 | Critical | Red |
| 50 to 74 | High | Orange |
| 25 to 49 | Medium | Yellow |
| 0 to 24 | Low | Blue |

### A Person's Score (BR-RISK-001)

The score **starts** from the worst problem, then other findings **add** to it: `start + (100 - start) x points / 100`.
The code is `data/identity-risk.ts`.

| Start | When |
|---|---|
| 50, plus 10 for each further one, up to 70 | An open Critical SoD violation, an unused account with Critical access, or Critical access granted out of band |
| 25 | A Critical entitlement or role, an open High SoD violation or an accepted Critical one, or an unused account or out-of-band access rated High |
| 0 | None of these |

| Adds points for | Up to |
|---|---|
| SoD policy violations (an accepted risk counts half) | 30 |
| High-risk access | 25 |
| Peer outliers | 10 |
| Unused accounts: no sign-in for more than 90 days | 10 |
| Out-of-band access not yet decided | 10 |
| Overdue reviews | 10 |
| No active manager | 5 |

Keep these promises in any design:

- Every point is explained, and the lines add up exactly to the score.
- A severe problem is never averaged away: it gives at least High.
- Something not measured is shown as not measured. It must never look safe.
- Fixing the cause lowers the score at once. Show what to do and the score after it.
- The score ranks people. It never decides alone: an open violation needs action at any score.
- Say what was found, never that the person did something wrong.

The points are our judgment, tested only on sample data. External identities do not use this calculation yet.

## Statuses

Use these labels and colors. Do not invent one. Actions on a record follow from its status; a finished record is read-only
unless the table says otherwise.

| Record | Statuses |
|---|---|
| Access request, as the employee sees it | Draft, Pending, Completed, Partially Completed (shown as "1 of 3 failed"), Rejected, Expired. A canceled request reads Canceled for administrators |
| Access request, as the approver sees it | Pending, Approved, Rejected |
| Access certification | Draft, Ready to Launch (waits for a person), Scheduled (starts by itself), Launched, Completed |
| SoD policy violation | Pending, In Progress, Completed. The lists are split into Active, Accepted Risk and Resolved. A completed one can be revised |
| Out-of-band change | Pending, Accepted, Reverting, Reverted, Revert Failed (can be retried) |
| Provisioning task | Pending, In Progress, Provisioned, Failed, Blocked, Waiting on Prerequisite, Skipped |
| Orphan account | Orphan, Resolved, Ignored, Deleted |
| Internal identity | Active, Inactive, Leaver Pending, Terminated, Disabled (by an administrator) |
| External identity | No Sponsor Assigned, Pending Approval, Active, Suspended, Inactive (rejected), Expired, Terminated |
| Onboarding request | Pending Approval, Approved, Rejected, Withdrawn |
| SoD, approval, birthright and provisioning policy | Draft, Active, Inactive. Draft was never on; Inactive was |
| Workflow | Draft, Active. Its versions can also be Inactive |
| Emergency access profile | Draft, Active |
| Entitlement, role | Active, Inactive |
| Role suggestion | Pending, Role Created, Rejected |
| CSV import | Checking, Awaiting Review, Importing, Completed, Discarded |

Overdue is not a status. It is a due date in the past, shown beside the status ("Overdue by 3 days").

**Colors.** Waiting on a person is a warning (yellow). Running by itself is info (blue). Finished well is success (green).
Failed, rejected or expired access is danger (red). Closed or switched off is neutral (gray).

## Proof for Auditors

Auditors do not ask for features. They ask for proof that access was approved, still fits, was reviewed and is kept apart.
So these are not friction to design away:

| What they ask to see | What the UI must keep |
|---|---|
| Access was approved | The approver, the date and the justification, on every decision |
| Access is reviewed regularly | Who reviewed what, when, what they decided, and what happened after |
| Risky combinations are controlled | Which policy and version, who accepted the risk, why, and until when |
| People who left lost their access | The leaving date beside the removal date |
| Manual changes were really made | Who completed the task, and the evidence |
| Nothing was altered | The audit log has no edit or delete. A correction is a new event |

- Every change to access or policy is logged with who, what, when and the result. From a record a person can reach its
  history, and from a log entry the record.
- Every report can be filtered and exported, and shows its scope, period and when it was made.
- "None found" is evidence. Say what was checked and that nothing was found; never leave it blank.
- An evidence package is a fixed copy: it keeps showing what it held when it was made.
- **SAMA** reports are matched to the framework's clauses. **ISO/IEC 27001** is a plain list of reports, with no claim
  about which control each one meets. **PCI DSS** is listed as Coming Soon.
- Never say the product makes a customer compliant with SOX, HIPAA, GDPR or anything else. It provides evidence.

## Numbers and Alerts

- A number on a dashboard opens the list it counts, and the list shows exactly those records.
- A person's dashboard counts their own work, not the whole company's.
- Color a change by whether it is good, not by up or down. Fewer orphan accounts is good; fewer finished reviews is bad.
- An alert always opens the place where it is dealt with. When the work is done, the alert is done.
- Admin alerts cover SoD violations, failed provisioning, requests, reviews due, orphan accounts, ended external access,
  CSV imports and out-of-band changes.

## Sample Data

- Same data on every load, so screenshots and checks match. No random values.
- Fictional people and companies only. Extend the shared data in `apps/design-system/src/data`; do not write records inside a screen.
- Keep the awkward cases on purpose: an orphan account, a missing owner, an overdue review, a failed task, a very long
  name, an empty list.
- Gaps marked `GAP:` in the seed files are deliberate. They feed the findings. Do not fill them in.
