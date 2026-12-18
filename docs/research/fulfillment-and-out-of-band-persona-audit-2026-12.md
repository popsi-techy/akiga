# Fulfillment and Out-of-Band Policies: Persona Walkthrough, Gaps and Competitors

- **Date:** 2026-12-18
- **Scope:** Fulfillment Policies, Out-of-Band Detection Policies, Provisioning Tasks, Out-of-Band Changes,
  Work Items, and how these features are spread across an application's tabs.
- **Method:** each persona used the prototype at `localhost:3001` (admin and reviewer consoles), then
  the code behind each screen was read to confirm what really happens. Competitor findings come from
  vendor documentation (section 7). Nothing was changed in the product.
- **Builds on:** [out-of-band-detection.md](out-of-band-detection.md) (OOB vendor research),
  [inbound-changes-audit-2026-12.md](inbound-changes-audit-2026-12.md) (OOB persona audit, findings A1 to A21),
  [new-features-audit-2026-12.md](new-features-audit-2026-12.md), PDR-0004 to PDR-0007. Findings that
  repeat an older one point to it instead of repeating it.

---

## 1. Summary

**The two features are each well built, but they do not know about each other, and the people they
name have nowhere to work.**

The fulfillment policy table and the out-of-band review rules are clear. Policy or Custom on one
Policies tab reads well, and every task has a reference, an origin and evidence. A real customer would
still hit five problems in the first week:

1. **Assignees get no queue (F1).** A fulfillment policy assigns work to Application Owner, User
   Manager, Entitlement Owner or a governance team. None of them can see it. Manual tasks appear
   only on the administrator's Provisioning Tasks page. The reviewer's Work Items lists out-of-band
   changes and nothing else. Assigning someone does not reach them.
2. **The loop is not closed (F2).** Someone completes a manual task by adding Write to `frank-w` in
   GitHub. The next sync finds Write on `frank-w`, and nothing links it to the completed task. With
   out-of-band detection on, it becomes an "Entitlement Granted" change to review. The person who
   followed the process gets flagged for it. The other way round fails too: a task marked completed
   but never done is never caught.
3. **A revert never becomes a manual task (F3).** Reverting an out-of-band change always creates an
   *Automated* task, even when the application has no outbound connection for it. It then fails, and
   finishing it by hand asks for no evidence. The fulfillment policy, which exists for exactly this
   case, is never consulted.
4. **Nothing says which operations are manual (F4).** The Policies tab says "4 of 11 operations
   assigned". It does not say which operations GitHub can do by itself and which will come back as
   tasks. That answer is on Configure > Manage Connections, in other words ("Account Entitlement
   Assignment", not "Assign Entitlement to Account"). Two of the eleven operations (licenses and IAM
   groups) have no connection at all.
5. **Nothing waits on anyone (F5).** A manual task has no due date, reminder, escalation or age. With
   20 pending tasks and 124 pending out-of-band changes in the seed, nobody is told and nothing moves.

**Market position (section 7).** Every vendor has manual tasks, and most treat "marked done" or
"ticket closed" as proof. Only SailPoint IdentityIQ holds a request until the next aggregation confirms
it. Our per-operation, per-application routing with an inherited Default Policy is already ahead of
everyone found. If fulfillment and detection share one record per change, so that a manual task is
confirmed by the sync and never flagged as out-of-band, that would be new: no vendor documents it.

---

## 2. Personas

| Persona | Job | Where they work today |
|---|---|---|
| **Priya Sharma, IGA Administrator** | Onboard applications, decide who fulfils and who reviews, keep queues near zero | Policies, Applications > Policies / Configure / Reconciliation, Provisioning Tasks, Out-of-Band Changes |
| **Daniel, Security Operations engineer** (fulfiller) | Make changes by hand in applications IGA cannot reach, then prove it | Nowhere of his own (F1). Today only an administrator can mark his work done |
| **Henry Taylor, Application Owner** (fulfiller and reviewer) | Fulfil tasks for his application, decide on changes his team made directly | Work Items (out-of-band only), email |
| **Maya, Auditor** | Prove every grant was approved and actually made, and every direct change was seen and decided | Reports, Audit Logs, the task and change records |

---

## 3. How It Works Today

### 3.1 Where a manual task comes from and who gets it

```mermaid
flowchart TD
    A[Access request approved<br/>Joiner / Mover / Leaver<br/>Review decision · License reclaim] --> B{Outbound connection<br/>for this operation?}
    B -- Yes --> C[Automated task<br/>connector call]
    C --> C1{Succeeds?}
    C1 -- Yes --> P[Provisioned]
    C1 -- No --> F[Failed<br/>Retry or Mark as Completed]
    B -- No --> M[Manual task · Pending]
    M --> R{Application uses...}
    R -- Custom assignments --> R1[Operation assigned?]
    R -- Active fulfillment policy --> R2[Operation assigned?]
    R -- Neither --> D[Default Policy]
    R1 -- No --> D
    R2 -- No --> D
    R1 -- Yes --> W[Waits for the assignees]
    R2 -- Yes --> W
    D --> W
    W --> X["Shown only on the admin's<br/>Provisioning Tasks page (F1)"]
    X --> Y[Admin marks Completed<br/>screenshot required]
    X --> Z[Admin marks Failed<br/>reason required]
    Y --> P
    P -. "next sync: no link (F2)" .-> O[Out-of-band detection]
```

Code: `resolveAssignees()` in `data/fulfillment-policies.ts`, `withAssignees()` in
`data/provisioning-tasks.ts`. Assignees only become a sentence in the task's reason ("Waits for
Security Operations to make the change in GitHub and mark it completed"). They are never a field
the list can show or filter.

### 3.2 An out-of-band change, from sync to decision

```mermaid
flowchart TD
    S[Sync: Accounts or Entitlements Fetch] --> D{Differs from<br/>IGA's record?}
    D -- No --> N[Nothing]
    D -- Yes --> T[Out-of-band change<br/>+ a task with status Provisioned, chip In Review]
    T --> RV{Review on, and this<br/>change type needs review?}
    RV -- No --> AA[Accepted automatically]
    RV -- Yes --> Q["Pending in Out-of-Band Changes<br/>and in Work Items for teams and named users"]
    Q --> DEC{Reviewer decides}
    DEC -- Accept --> AC[IGA records the access]
    DEC -- Revert --> RT["Revert task · always Automated (F3)"]
    RT --> RC{Outbound connection exists?}
    RC -- Yes --> RV2[Reverted]
    RC -- No --> RF[Revert failed]
    RF --> MC["Mark as Completed<br/>no evidence asked (F3)"]
    MC --> RV2
    AC -. "never reviewed again<br/>(older finding A14)" .-> LATER[Next certification?]
```

Two things a sync depends on are not shown next to the switch that turns detection on: how often
the application syncs (GitHub: "Next Sync: Not Scheduled", so detection never runs unless someone
syncs by hand, F9), and whether the reverse operation is configured.

### 3.3 Where an administrator sets things up (the spread)

```mermaid
flowchart LR
    subgraph APP[Application detail]
      OV[Overview<br/>approval policy shown<br/>fulfillment and OOB policy not shown]
      CF["Configure > Manage Connections<br/>which operations are automated"]
      PO[Policies<br/>Approval · Out-of-Band · Fulfillment]
      RE[Reconciliation<br/>sync schedule and history]
      OW[Owners<br/>who Application Owner resolves to]
    end
    subgraph GOV["Governance Rules > Policies"]
      FP[Fulfillment Policies]
      OP[Out-of-Band Detection Policies]
    end
    subgraph ADM[Administration]
      PT[Provisioning Tasks]
      OC[Out-of-Band Changes]
    end
    GT[Governance Teams]
    WI["Reviewer console > Work Items"]

    CF -- "missing connection = manual task<br/>(not stated anywhere, F4)" --> PO
    PO -- Policy --> FP
    PO -- Policy --> OP
    RE -- "no schedule = no detection (F9)" --> PO
    OW -- resolves --> FP
    GT -- resolves --> FP
    FP -- assigns --> PT
    OP -- routes --> OC
    OC --> WI
    PT -. "no link to Work Items (F1)" .-> WI
```

To answer "what happens when someone requests Write in GitHub?", Priya has to open five places:
Configure (is Assign automated?), Policies (custom or policy?), the policy or the custom table (who?),
Owners or Governance Teams (who is that, in names?), and Reconciliation (will a sync ever confirm it?).

---

## 4. Persona Walkthroughs

### 4.1 Priya, IGA Administrator: onboarding GitHub

1. **Policies > Fulfillment Policies.** Five policies. The Default Policy covers 19 applications and
   gives every operation to Security Operations. Clear.
2. **Default Policy > Applications (19).** Lists Google Workspace, Active Directory, Microsoft Entra ID
   and other fully connected applications. *Hurdle:* she cannot tell which of these ever create a
   manual task. For a connected application the policy only matters for the operations it cannot do,
   and the list does not say which those are (F4).
3. **GitHub > Policies.** Fulfillment is Custom: "4 of 11 operations assigned; the rest use the
   Default Policy", with "IT Administrators +1". *Pitfall:* she reads that IT Administrators handle
   GitHub. A pending Write grant for `frank-w` actually waits for Security Operations, because Assign
   Entitlement is one of the seven left to the Default Policy. The card shows the 4 and hides the 7
   (F6).
4. **Out-of-Band Detection** has its switch on and a "Manual" chip beside it. *Hurdle:* "Manual" here
   means GitHub syncs only by hand. The same word means a manual task (Mode column), a manually
   linked account (Correlation) and a manually added resource. Next Sync reads "Not Scheduled", so
   detection is on but will never run by itself (F9, F10).
5. **Configure > Manage Connections.** Account Create, Update, Group Create, Group Update, Group
   Delete, Entitlement Assignment and Revocation are "Not Added". Account Delete is "1 of 1
   incomplete". So nearly every GitHub operation will be manual. *Hurdle:* nothing on the Policies tab
   or the Overview says so. Overview's Needs Attention lists "Deactivate leaver needs setup" but not
   "6 operations will become manual tasks" (F4).
6. **Overview > Governance** shows Approval Policy but not which fulfillment or out-of-band policy
   applies (F7).

### 4.2 Daniel, Security Operations: fulfilling the GitHub grant

1. He is not told. No notification is created for a new manual task. The bell's provisioning item is
   about a failed joiner run (F1, F5).
2. He has no queue. The reviewer console's Work Items says "Decisions assigned to you outside access
   requests" and lists only out-of-band changes. The task is on the admin-only Provisioning Tasks page
   (F1).
3. If he could open it, the drawer is good: operation, entitlement, account, user identity and
   "Make this change manually in GitHub". *Gaps:* there is no link or deep path into GitHub, no copy
   button for the account name, and nothing says why IGA cannot do it itself (F11).
4. **Mark as Completed** asks for one screenshot and an optional justification. *Pitfalls:* the record
   does not say who completed it (F12), and a screenshot is trusted without the next sync checking
   it (F2).
5. Two days later the sync finds Write on `frank-w`. With detection on and Entitlement Granted under
   review, it would be an out-of-band change, and Henry would be asked to accept or revert Daniel's
   correct work (F2).

### 4.3 Henry, Application Owner: reviewing and fulfilling

1. Work Items shows 40 pending out-of-band changes, newest first. *Hurdles carried over:* no risk, no
   age, no matching IGA request in the drawer (older A3, A12). The Event Type column says
   "Entitlements Fetch" for an *Account Attribute Changed* on NetSuite, which reads as an error.
2. He chooses Revert on a grant. The dialog says "The entitlement is removed from the account". It
   does not say whether IGA can do that, or whether it will become someone's manual task (F3, older A4).
3. Fulfillment policies name him (Application Owner) on Create Account in Engineering Tools, but he
   never sees those tasks (F1).

### 4.4 Maya, Auditor: proving a manual grant

1. She needs approval, fulfilment and confirmation for each grant. She finds the request (approved),
   the task (Provisioned, screenshot), and stops: there is no confirmation that the account really has
   the access, and the task does not record who completed it (F2, F12).
2. Out-of-band tasks are listed with Mode **Manual** and status **Provisioned**, while their review is
   still open. "Manual and provisioned" reads as "someone did this by hand and it is done". It means
   "someone changed it outside IGA and nobody has decided yet" (F8).
3. No export of tasks or changes (older A19).

---

## 5. Findings

Severity: **High** breaks the job or trust, **Medium** costs time or causes errors, **Low** polish.
Older OOB findings (A1 to A21, O1 to O11) still open are not repeated, except where they combine with
a new one.

### 5.1 Fulfillment

| # | Sev | Finding | Suggested direction |
|---|---|---|---|
| F1 | High | **Assignees have no queue and no notice.** Tasks are listed only on the admin Provisioning Tasks page, and assignees are a sentence in the reason. Application Owner, User Manager, Entitlement Owner and team members never see the work. | Resolve roles to people when the task is created. Add manual tasks to Work Items (a Provisioning tab beside Out-of-Band), filtered to the signed-in person, and notify on creation. Add an **Assigned To** column and filter to Provisioning Tasks. |
| F2 | High | **No closed loop.** Completing a task never checks the next sync, and a matching sync never clears the task. A correct manual change is then flagged as out-of-band, and a false completion is never caught. `plannedIgaRecord` in the OOB drawer is seeded demo data, not a match. | Add **Awaiting Confirmation** between Completed and Provisioned: the next sync confirms it or reopens it as **Not Found**. Before raising an out-of-band change, match against open or recently completed tasks and approved requests on the same account, entitlement and operation. |
| F4 | High | **Which operations are manual is never shown.** The policy lists 11 operations for every application. Whether an application can do one itself is on Configure, under other names. | On Policies > Fulfillment, and on each policy's Applications tab, show per application "Automated: 2 · Manual: 9". In the custom table, mark each operation Automated (connection name) or Manual. Use one vocabulary for connections and operations. |
| F5 | High | **No SLA, reminder or escalation.** Tasks have no due date or age. A leaver's Delete Account can sit for weeks. | Per operation: due in N days, remind at N, escalate to a fallback (the Default Policy's assignee, or the application owner's manager). Show age and "Overdue" in every list. Leaver and revoke operations should default to tighter SLAs. |
| F6 | Medium | **The custom card hides the fallback.** "4 of 11 assigned · IT Administrators +1" makes the 7 unassigned operations look like IT's. | Show both sides: "IT Administrators on 4 operations · Security Operations (Default Policy) on 7". |
| F11 | Medium | **The task gives no help doing it.** No reason it is manual, no deep link, no copy action, no instructions per application. | Add "Why manual: no Account Entitlement Assignment connection". Allow per-application fulfilment instructions and a link template on the policy or application. |
| F12 | Medium | **Completion records no person.** `TaskCompletion` has time, evidence and note, but not who. | Record the signed-in person and why they could (assignee, team, administrator override). |
| F13 | Medium | **Disable and Enable Account are hidden inside Update Account.** Policies cannot send a disable to someone different from an attribute edit, though their risk differs. | List Disable Account and Enable Account as operations. |
| F14 | Medium | **No ticketing hand-off.** Most enterprises fulfil disconnected apps through ServiceNow or Jira. There is no "create a ticket and close the task when the ticket closes" option. | Add a fulfilment method per operation: Assign to People, or Create Ticket (ServiceNow, Jira), with the ticket number on the task. |
| F15 | Medium | **A missing assignee strands the task.** If the application has no owner, the person has no manager, or a team is empty or deleted ("Deleted Team" label), the task waits for nobody. Only User Manager on an orphan account is handled. | Fall back to the Default Policy, then to administrators, and flag the task "No Assignee". Warn on the policy when a role cannot resolve for some applications. |
| F16 | Low | **Bulk completion.** One task at a time, each with its own screenshot. A leaver in a disconnected app can mean 20 removals. | Select tasks of one application and complete them together with one piece of evidence. |
| F17 | Low | **Licenses and IAM Groups are operations without connections.** Configure has no License or IAM Group connection, so these always fall to people, and nothing says so. | Mark them "Always manual for this application" until a connection type exists. |

### 5.2 Out-of-band detection

| # | Sev | Finding | Suggested direction |
|---|---|---|---|
| F3 | High | **A revert ignores fulfillment.** Revert tasks are always Automated. Without the reverse connection they fail, and Mark as Completed on them asks for no evidence. | Decide the revert mode when it is chosen: Automated if a connection exists, otherwise a Manual task assigned by the fulfillment policy, with the same evidence as any other. Say which in the Revert dialog ("Security Operations will remove it by hand"). |
| F8 | Medium | **Out-of-band tasks read as manual work done.** Mode Manual, status Provisioned, chip In Review. | Give them their own mode, **Outside IGA**, or show no mode, and keep the In Review chip. |
| F9 | Medium | **Detection can be on with no sync scheduled.** GitHub: switch on, Next Sync "Not Scheduled". | On the switch, show "Checks on every sync · next: not scheduled", with Set Schedule. Warn when turning it on with no schedule. |
| F18 | Medium | **Quick filters are not useful at scale.** Out-of-Band Changes shows three applications with 7 pending each, alphabetical among ties. With 124 pending, the reviewer needs risk, age and change type more. | Quick filters for High Risk, Older Than 7 Days and Entitlement Granted. Keep application in Filter. |
| F19 | Low | **The Event Type column confuses.** "Entitlements Fetch" beside Account Attribute Changed reads as a mismatch. | Name the column Found By, or drop it from the list and keep it in the drawer. |

### 5.3 The spread across an application

| # | Sev | Finding | Suggested direction |
|---|---|---|---|
| F7 | Medium | **Overview shows one policy of three.** Governance lists Approval Policy only. | Show Approval, Fulfillment and Out-of-Band, each with Policy or Custom, plus "Open manual tasks: n" and "Pending changes: n". |
| F10 | Medium | **"Manual" means four things.** Sync type, task mode, correlation link and resource source. | Sync: "On Demand". Task: "Manual". Link: "Linked by Hand". Resource: "Added by Hand". |
| F20 | Medium | **No single answer to "what happens when X is requested here?"** Five tabs are needed (section 3.3). | Add a **Provisioning Summary** on the Policies tab: per operation, Automated (connection) or Manual (assignees, SLA), and whether detection reviews it. It is one table, built from data that exists. |
| F21 | Low | **A policy's Applications tab only shows names.** | Add columns: Connected, Manual Operations, Open Tasks, Last Sync. |

---

## 6. What It Should Look Like

### 6.1 A closed loop for one manual grant

```mermaid
sequenceDiagram
    autonumber
    actor Req as Requester
    participant IGA
    participant FP as Fulfillment Policy
    actor Dan as Daniel (Security Ops)
    participant App as GitHub
    participant Sync as Next Sync

    Req->>IGA: Request Write on GitHub (approved)
    IGA->>IGA: No Assignment connection, so manual
    IGA->>FP: Who does Assign Entitlement for GitHub?
    FP-->>IGA: Security Operations · due in 2 days
    IGA->>Dan: Work Items + notification
    Dan->>App: Adds Write to frank-w
    Dan->>IGA: Mark as Completed (screenshot)
    IGA->>IGA: Status Awaiting Confirmation
    Sync->>App: Entitlements Fetch
    Sync->>IGA: frank-w has Write
    IGA->>IGA: Matches the task, so Provisioned (Confirmed)
    Note over IGA: No out-of-band change is raised
    alt Not found by the sync
        IGA->>Dan: Reopened as Not Found
    end
```

### 6.2 One decision on a revert

```mermaid
flowchart TD
    R[Reviewer chooses Revert] --> C{Reverse connection<br/>configured?}
    C -- Yes --> A[Automated revert task]
    C -- No --> M[Manual revert task<br/>assigned by the fulfillment policy]
    A --> V[Next sync confirms]
    M --> E[Completed with evidence] --> V
    V --> D[Reverted]
```

### 6.3 One Provisioning Summary per application (F20)

| Operation | How | Who / Connection | Due | Out-of-Band Review |
|---|---|---|---|---|
| Create Account | Manual | Application Owner | 2 days | Reviewed |
| Assign Entitlement to Account | Manual | Security Operations (Default Policy) | 2 days | Reviewed |
| Remove Entitlement from Account | Manual | IT Administrators | 1 day | Reviewed |
| Delete Account | Automated | Deactivate Leaver (incomplete) | Not applicable | Not reviewed |

---

## 7. Competitors

Researched 2026-12-18 from vendor documentation and community forums. Saviynt's and Lumos's documentation
needs a login, so those rows rest on forum posts and are marked unverified where they could not be
confirmed. Out-of-band detection itself is covered in [out-of-band-detection.md](out-of-band-detection.md);
this section covers manual fulfillment, closing the loop, and how applications are configured.

### 7.1 Manual fulfillment

| Vendor | Who gets the task | Per operation | Fallback | Due date, escalation | Ticketing | Confirmed by the next sync |
|---|---|---|---|---|---|---|
| SailPoint ISC | The source owner, one person. Governance groups are rolling out (first to complete closes it) | No | None built in; customers write workflows | None documented | ServiceNow, Jira through Service Desk Integration | Partly: a second work item if aggregation does not see it within 24 hours |
| SailPoint IdentityIQ | Work item owner (application owner or workgroup) | Through workflow customization | Workflow | Generic work item escalation | Yes | **Yes**: Completed Pending Verification, then Verified or Partially Complete |
| Saviynt EIC | Endpoint Provisioning Owner or multi-step owners, a user or a group | Unverified | **Admin**, often even when owners are set | Not documented | ServiceNow | Unverified |
| Okta Identity Governance | Admin dashboard Tasks, and Access Request tasks | No | Delegates | Not documented | Through Okta Workflows | No |
| Microsoft Entra ID Governance | No native task: a Logic App per access-package stage hands off to ServiceNow | Per stage (approved, removed) | None | **Fails the assignment after 14 days**, without escalating | ServiceNow, by callback | No: ticket closed means done |
| ConductorOne | Provisioning method set **per entitlement**: connector, manual, ticket, webhook or a chain; removal set separately | Per entitlement | **Application owner** when provisioning errors | Not documented | Jira, ServiceNow, Freshservice, Linear, HaloITSM | Partly: grant origin on sync |
| Lumos | App admins, with steps, wait periods and instructions | Per step | Unverified | Wait period | Unverified | No: "Confirm" explicitly changes nothing |
| Zluri | Default assignee per kind of application (users, a role or a group) | No | **Fallback assignee** setting | **Due in N days**, reminders by hand | Jira, Slack, email delivery | No |
| Opal | A ticket, created unassigned | Add and remove | Not applicable | No | Jira, Linear, ServiceNow, Freshservice, Shortcut, Notion | Ticket status only |
| akiga today | Per application and per operation: owner roles or governance teams, Default Policy behind | **Yes, 11 operations** | Default Policy (a missing person is not handled, F15) | None (F5) | None (F14) | None (F2) |

Sources: [SailPoint ISC Task Manager](https://documentation.sailpoint.com/saas/user-help/task_manager.html),
[ISC governance-group tasks](https://developer.sailpoint.com/discuss/t/new-capability-manual-task-support-for-governance-groups/223811),
[ISC ServiceNow status mapping](https://documentation.sailpoint.com/connectors/servicenow/sdim/help/integrating_servicenow_sdim/status_mapping.html),
[IdentityIQ Lifecycle Manager](https://documentation.sailpoint.com/identityiq/help/lifecycle_manager/lifecyc_manager_compo.html),
[IdentityIQ provisioning summary](https://documentation.sailpoint.com/identityiq/8.5/help/provisioning/summary.html),
[Saviynt forum: owners](https://forums.saviynt.com/t5/identity-governance/disconnected-app-assign-tasks-to-different-admins-users/m-p/28162),
[Saviynt forum: tasks go to Admin](https://forums.saviynt.com/t5/identity-governance/task-owner-always-showing-as-quot-admin-quot/m-p/91006/highlight/true),
[Okta manual tasks](https://support.okta.com/help/s/article/managing-manual-provisioning-and-deprovisioning-tasks),
[Okta request tasks](https://help.okta.com/oie/en-us/content/topics/identity-governance/access-requests/manage-tasks.htm),
[Entra ticketed provisioning](https://learn.microsoft.com/en-us/entra/id-governance/entitlement-management-ticketed-provisioning),
[ConductorOne provisioning](https://www.c1.ai/docs/product/admin/provisioning),
[ConductorOne ticketing](https://www.c1.ai/docs/product/admin/external-ticketing),
[Lumos manual tasks](https://developers.lumos.com/docs/manual-tasks),
[Zluri provisioning](https://help.zluri.com/docs/provisioning-deprovisioning),
[Zluri task dashboard](https://help.zluri.com/docs/manual-tasks-and-task-dashboard),
[Opal ticket propagation](https://docs.opal.dev/docs/ticket-propagation).

**Where we already lead.** No vendor found routes manual work per operation and per application with an
inherited default the way our fulfillment policy does. ConductorOne goes further only in one direction
(per entitlement), and Zluri has a default but not per operation.

### 7.2 Closing the loop

- **IdentityIQ is the reference.** A request stays in *Completed Pending Verification* until aggregation
  finds the access, and ends *Partially Complete* after a timeout. Its documentation says why: closing a
  work item "does not necessarily indicate all the work was completed". Turning on auto-verify skips this,
  and the community warns against it.
- **ISC** gives the owner 24 hours to aggregate, then creates a second work item. Users read it as a
  duplicate. A manual completion in ISC also does not fire the Provisioning Completed trigger, and access
  can show Completed with no account behind it.
- **Ticket-based vendors** (Entra, Opal, ConductorOne, ISC's service desk) treat "ticket closed" as
  "access granted". Nobody checks the application.
- **No vendor documents the race in F2**: the sync runs after the person makes the change and before they
  click Done, so their correct change looks unexplained. Only IdentityIQ's verification state and ISC's
  grace window tolerate it, and only by accident.

### 7.3 Configuration spread

- **Saviynt** splits one application across Security System, Endpoint and Connection, sometimes one set
  per connection. The provisioning owner sits on the Endpoint. G2 reviewers cite the complex setup.
- **Entra** puts fulfillment on the access-package policy, not on the application: catalog, package,
  policy and extension have to be crossed to see how one application is fulfilled.
- **SailPoint ISC** makes sources read-only until provisioning is turned on explicitly, and requires the
  source owner at creation, so manual routing follows from setup.
- **ConductorOne** sets provisioning per entitlement, with account mapping behind a menu.
- **Okta** shows provisioning tabs only once the feature is on, and keeps governance elsewhere.
- **Nobody** shows, on the application, which approval, fulfillment and review rules apply and whether
  they are inherited. F7 and F20 would be first.

### 7.4 Pitfalls seen in the market, and how to avoid them

| Pitfall | Seen in | Our guard |
|---|---|---|
| "Done" or "ticket closed" taken as proof | ISC disconnected sources, Lumos, Entra, Opal | Awaiting Confirmation until the sync agrees (F2) |
| Silent fallback to a super-administrator | Saviynt | A visible No Assignee state and a named fallback (F15) |
| Unrelated operations merged into one task | ISC (same owner, several sources) | One task per operation, grouped only for bulk completion (F16) |
| Tasks orphaned when the owner leaves | ISC | Resolve roles when the task is created, and again when the person leaves |
| A timeout that fails the request but tells nobody | Entra (14 days) | Escalate before failing (F5) |
| Duplicate tasks or tickets after re-polling | ISC | Reopen the same task as Not Found, never create a second one |
| No bulk cancel; stale queues need API scripts | ISC, Okta | Bulk complete and bulk cancel with a reason (F16) |
| More people with admin rights in each application | ISACA on disconnected applications | Prefer ticketing to named people for sensitive applications (F14) |

### 7.5 Patterns to adopt

1. **Pending verification** (IdentityIQ): F2.
2. **A grace window before flagging** (ISC): an open or recently completed task on the same account,
   entitlement and operation explains the change, so no out-of-band change is raised. F2.
3. **A separate, stricter path for removals** (ConductorOne): F5, F13.
4. **Due in, reminder and fallback assignee** (Zluri): F5, F15.
5. **Team assignment, first to complete closes it, the person recorded** (ISC governance groups): F1, F12.
   This matches the open assumption in PDR-0004.
6. **Ticketing as a fulfillment method, still confirmed by the sync** (ConductorOne, Opal): F14.
7. **Bulk complete and cancel, with a Canceled state** (Okta, Zluri): F16.
8. **The applicable policies on the application** (nobody): F7, F20.

---

## 8. Recommended Order

1. **Reach the people (F1, F12, F15).** Without a queue the policy does nothing. It uses resolution
   that already exists in `resolveAssignees`.
2. **Close the loop (F2, F3).** One match between tasks, requests and sync results removes false
   out-of-band changes and catches false completions. Reverts then use fulfillment.
3. **Show the shape (F4, F6, F7, F9, F20).** Mostly reading data the prototype already has.
4. **Make it move (F5, F14, F16).** SLAs, escalation, ticketing and bulk completion.
5. **Polish (F8, F10, F11, F13, F17, F18, F19, F21).**

---

## 9. Where to Look

- Fulfillment: `data/fulfillment-policies.ts` (`resolveAssignees`), `components/product/fulfillment/`,
  `/iga/fulfillment-policies`.
- Tasks: `data/provisioning-tasks.ts` (`withAssignees`, `completeTask`, `outOfBandTasks`),
  `components/product/provisioning/ProvisioningTasksPage.tsx`, `/iga/provisioning-tasks`.
- Out-of-band: `data/out-of-band.ts` (`resolveOobChanges`, `completeOobRevert`, `plannedIgaRecord`),
  `data/out-of-band-policies.ts`, `/iga/out-of-band-changes`, `/iga/out-of-band-policies`.
- Application: `components/product/directory/ApplicationPoliciesTab.tsx`, `ProvisioningSetupTab.tsx`,
  `/iga/directory/applications/app-github?tab=policies`.
- Reviewer queue: `/iga/reviewer/work-items`, `data/reviewer-queue.ts`.
