# Competitor research: nested entitlements and out-of-band change detection

Researched 2026-12-09 against public vendor docs, vendor knowledge bases and community forums.
Vendors: Okta Identity Governance (OIG), Saviynt Enterprise Identity Cloud (EIC), SailPoint Identity
Security Cloud (ISC) and IdentityIQ (IIQ), Zluri, Lumos, Microsoft Entra ID Governance.

**Source quality.** "Official" means vendor documentation or help center. Saviynt's official docs
(docs.saviyntcloud.com) are mostly behind login, so Saviynt findings rely on its public
knowledge-base articles and forum answers from Saviynt staff. Those findings are labeled as such.
Zluri and Lumos publish few technical docs, so most of their cells are **Unclear**. Anything we could
not confirm from a source is marked Unclear.

Terminology: in our product an **orphan** is an app account not linked to any identity. That is a
separate problem from **out-of-band (OOB) changes**, which are access changes made directly in the
target app. Some vendors bundle the two. Those cases are flagged below.

---

## Summary

- **Nested entitlements are mostly "display-only" in the market.** SailPoint ISC aggregates
  parent/child entitlement links (`hierarchyAttribute`) and shows them on a "Parent and Child
  Entitlements" tab. It uses the hierarchy for privilege inheritance, but certifications do not
  expand it. Saviynt has the richest model: child entitlements (up to 5 levels through REST) plus a
  separate **Entitlement Map** that does provision the mapped entitlements together. Entra and Okta
  have no entitlement hierarchy. They bundle access instead, through access packages and entitlement
  bundles. Entra access reviews flatten nested groups into individual users.
- **Prerequisites ("must hold X to get Y") are rare.** IIQ's Required/Permitted roles come closest.
  Entra has the inverse (incompatible packages and groups, a one-way SoD check). No vendor documents a
  clean entitlement-to-entitlement prerequisite in the request UI.
- **Out-of-band detection is aggregation-based everywhere.** No vendor in this set documents
  real-time detection. SailPoint (ISC and IIQ) and Okta have it as a first-class feature. Saviynt has
  it as an endpoint setting plus a revoke job. Entra and Lumos/Zluri have no documented equivalent.
- **Remediation models:** default-accept-and-log with optional auto-revoke rules (Okta), event
  triggers that start workflows (revoke, notify, micro-certify) (SailPoint ISC), auto-revoke or
  revoke-and-re-request (Saviynt), and per-change approval with automatic reversal on reject, or a
  triggered certification (IIQ).
- **Biggest UX gap in the market:** nobody shows an OOB change as a reviewable diff with
  before/after, an attribute watch-list and a one-click Accept or Revert, all in one place. Okta's
  Import > Entitlements diff list is the closest.

---

## Feature A: Nested / hierarchical entitlements

### Comparison table

| Capability | Okta OIG | Saviynt EIC | SailPoint ISC / IIQ | Zluri | Lumos | Entra ID Governance |
|---|---|---|---|---|---|---|
| Entitlement parent/child hierarchy | **No.** Flat entitlements; groups and bundles instead | **Yes.** Child entitlements (ENT2), REST import up to 5 levels (forum) | **Yes.** ISC `hierarchyAttribute` on the source schema; IIQ group hierarchy | **Unclear.** Blog says it flattens nested group paths | **Unclear** | **No.** Native nested groups exist in the directory but are not an entitlement model |
| How the hierarchy is shown | n/a | **Partial.** Child entitlements tab on the entitlement (forum) | **Yes, list.** "Parent and Child Entitlements" tab; no graph | Unclear | Unclear | n/a |
| Effective/inherited access shown | **Partial.** "View access details" shows how access was granted | Unclear | **Partial.** Effective *privilege level* inherits from parents (ISC) | **Partial.** Marketing claims a flattened user-level view | Unclear | **Yes, in reviews.** Nested group members flattened to individual users |
| Bundles / "held together" | **Yes.** Entitlement bundles (request only) | **Yes.** Entitlement Map provisions mapped entitlements with the parent | **Yes.** Access profiles and roles (ISC); roles (IIQ) | **Partial.** Playbooks; no documented bundles | **Partial.** Defaulted permission per app | **Yes.** Access packages |
| Prerequisites ("must hold X to get Y") | **No** (not documented) | **Partial.** Request filters on child entitlements (forum) | **Partial.** IIQ Required/Permitted roles; ISC none | Unclear | Unclear | **Inverse only.** Incompatible packages/groups (SoD) |
| Hierarchy affects requests | No | **Partial.** Entitlement Map can auto-create child tasks | **No (ISC).** Community: a child can still be requested when the parent is held | Unclear | Unclear | n/a |
| Reviewers see inherited access | **Partial.** Bundle and group resources can be certified; group-granted access must be remediated manually | Unclear | **No (ISC).** Nested AD groups not expanded in campaigns; IIQ flags missing required access | **Partial** (group-based reviews) | Unclear | **Yes.** Flattened; removal only drops direct membership |
| SoD uses hierarchy | Unclear | Unclear | Unclear (ISC); IIQ SoD on roles/entitlements | Unclear | Unclear | **Partial.** Incompatibility on packages and groups; nested-group handling unclear |

### Per-vendor notes

**Okta OIG**
- Entitlements are flat app attributes. They are granted by policy rules (birthright), entitlement
  bundles (request-only), or admin/API custom assignment. Custom assignment stops policy grants
  until the user is reverted to policy.
  [Understanding entitlement grants](https://support.okta.com/help/s/article/understanding-entitlement-grants)
- Entitlement bundles are "groups of entitlements". They cannot be directly assigned, only
  requested. Certification campaigns can cover entitlements, bundles, Okta groups and push groups.
  [OIG Entitlement Management technical intro](https://support.okta.com/help/s/article/oig-entitlement-management-a-technical-introduction),
  [Okta blog](https://www.okta.com/blog/product-innovation/okta-identity-governance-entitlement-management/)
- Limitation: automated revocation from a campaign applies only to individually assigned resources.
  Access via group membership or group rules must be remediated manually.
  [Identity Governance FAQs](https://support.okta.com/help/s/article/Identity-Governance-FAQs)
- No documented entitlement hierarchy or prerequisite. **Unclear** whether nested-group inheritance
  is shown anywhere.

**Saviynt EIC** (sources: public forum and knowledge base, not the gated official docs)
- Two mechanisms:
  1. **Child entitlements** (stored in ENT2), for parent/child within the same endpoint.
  2. **Entitlement Map** (ENTMAP), used when requesting a parent should also create provisioning
     tasks for the mapped entitlements.

  [Entitlement map vs associated entitlement](https://forums.saviynt.com/t5/identity-governance/difference-between-entitlement-map-associated-entitlement-and/td-p/120834),
  [Entitlement map thread](https://forums.saviynt.com/t5/general-discussions/entitlement-map/m-p/2011)
- The REST connector imports hierarchy "till 5-level".
  [Hierarchy via REST connector](https://forums.saviynt.com/t5/general-discussions/rest-connector-how-to-set-entitlements-hierarchy-where-child/td-p/2970),
  [KB: import hierarchical entitlement](https://forums.saviynt.com/t5/saviynt-knowledge-base/how-to-import-hierarchical-entitlement-using-rest-connector/ta-p/37369)
- Requesting children in ARS (the access request system) is controlled by a "Config For Requestable
  Entitlement In ARS" filter on the entitlement type, or by adding the child under the Entitlement
  Map with a request filter. This acts as a soft prerequisite and a cascading picker.
  [Parent-child selection in access form](https://forums.saviynt.com/t5/identity-governance/how-to-setup-parent-child-entitlement-selection-in-access-form/td-p/102028),
  [Request entitlement with hierarchy](https://forums.saviynt.com/t5/identity-governance/request-for-entitlement-with-parent-child-hierarchy/m-p/24449)
- **Unclear:** how certifications and SoD treat child entitlements.

**SailPoint ISC / IIQ**
- ISC: the hierarchy is defined through the source schema `hierarchyAttribute` (API, or CSV for
  delimited sources) and shown on the entitlement's **Parent and Child Entitlements** tab.
  Effective privilege level = max(direct level, highest inherited level of any parent). The UI shows
  "Effective Privilege Level Derived By: Inheritance".
  [Managing Entitlements](https://documentation.sailpoint.com/saas/help/access/entitlements.html),
  [Effective privilege](https://documentation.sailpoint.com/saas/help/privilege/effective_privilege.html)
- Community reports that ISC only *displays* the hierarchy. A child can still be requested or
  provisioned when the parent is already held, and certifications do not expand nested AD groups.
  The workaround is a role per nested parent group. Role nesting is limited to Role → Access Profile
  → Entitlement; there is no role-to-role inheritance in ISC.
  [Why ISC is not truly supporting entitlement hierarchy](https://developer.sailpoint.com/discuss/t/why-isc-is-not-truly-supporting-entitlement-hierarchy/149751),
  [Nested AD group certifications via role composition](https://developer.sailpoint.com/discuss/t/tackling-nested-ad-group-certifications-in-sailpoint-isc-using-role-composition/217009),
  [Nested roles in ISC](https://developer.sailpoint.com/discuss/t/nested-roles-in-sailpoint-isc/224123)
- IIQ: business roles link to IT roles through **Required** roles (auto-provisioned) and **Permitted**
  roles (discretionary, requestable). This is the closest thing to "must hold / may hold". Access
  reviews can show reviewers when required access is missing. Organizational roles build a nesting
  tree, and the Role Viewer shows "Inherited Roles".
  [IIQ Role management concepts](https://documentation.sailpoint.com/identityiq/help/roles_groups_and_populations/roles/role_management_concepts.html),
  [Required and permitted access (8.3)](https://documentation.sailpoint.com/identityiq_83/help/rolemgmt/required_access_and_perm.htm),
  [Role Viewer tab](https://documentation.sailpoint.com/identityiq/help/roles_groups_and_populations/roles/role_modeling/role_viewer_tab.html)

**Zluri**
- Group-based access reviews use SSO groups synced from IdPs, which are not built in Zluri. Review
  remediation playbooks can be tied to apps or groups.
  [Group-based access reviews](https://www.zluri.com/blog/introducing-group-based-access-reviews-in-zluri),
  [Setting up access reviews](https://help.zluri.com/docs/setting-up-access-reviews-in-zluri)
- Marketing claims it traces nested group paths and flattens them into a user-level view. There is
  no technical doc for this.
  [Reduce risk in group-based access control](https://www.zluri.com/blog/ways-to-reduce-risk-in-group-based-access-control)
- No documented entitlement hierarchy, prerequisites, or hierarchy-aware SoD: **Unclear**.

**Lumos**
- The AppStore is a catalog of requestable apps and permissions. A permission can be "defaulted"
  (the requester picks only the app), and "who can request" and visibility are set per permission.
  No documented bundles, hierarchy or prerequisites.
  [AppStore quick start](https://support.lumos.com/articles/7910043985-lumos-appstore-quick-start-guide),
  [AppStore API](https://developers.lumos.com/reference/appstore)
- Nested groups and hierarchy: **Unclear.**

**Microsoft Entra ID Governance**
- Nested groups are native to the directory. In **group access reviews, nested groups are
  flattened** and members appear as individual users. A "deny" removes only *direct* membership; the
  user is not removed from the nested group.
  [Create an access review](https://learn.microsoft.com/entra/id-governance/create-access-review)
- Bundling is done through **access packages**. SoD is done through **incompatible access packages
  and groups**. This check is one-way and only blocks *new requests*; existing assignments are not
  removed. Whether incompatibility considers nested membership: **Unclear.**
  [Separation of duties checks](https://docs.azure.cn/en-us/entra/id-governance/entitlement-management-access-package-incompatible)
- No entitlement hierarchy or prerequisite model.

---

## Feature B: Out-of-band change detection

> For the focused view (competitor steps, comparison with what we built, open gaps), see
> [out-of-band-detection.md](out-of-band-detection.md).

### Comparison table

| Capability | Okta OIG | Saviynt EIC | SailPoint ISC | SailPoint IIQ | Zluri | Lumos | Entra ID Governance |
|---|---|---|---|---|---|---|---|
| Detects OOB entitlement changes | **Yes.** Identity reconciliation, "entitlement drift" (Early Access) | **Yes.** Per-endpoint OOB access detection | **Yes.** Native Change Detection | **Yes.** Native Change Detection | **Unclear.** Marketing mentions "identity drift" | **Unclear.** Marketing only | **Partial.** Workbook of app-role changes not made through access packages |
| Detection mechanism | Import-diff against baseline | Reconcile; access without an IGA task key counts as OOB | Aggregation diff | Pre/post aggregation snapshot + refresh | Unclear | Unclear | Audit logs / Log Analytics |
| Detects OOB account create/delete | **Yes.** Unmanaged accounts | **Partial.** Entitlements only; accounts via analytics | **Yes.** Create/update/delete | **Yes** | Unclear | Unclear | **Partial.** Account discovery, "matched but unassigned" |
| Non-entitlement attribute changes | Unclear | Unclear | **Yes.** Selectable attributes | **Yes.** Selectable attributes | Unclear | Unclear | No |
| Admin list of OOB changes | **Yes.** App > Import > Entitlements diff list | **No dedicated list.** Analytics report | **Partial.** Audit search + events; no dedicated screen | **Partial.** Work items / certifications | Unclear | Unclear | **Partial.** Workbook |
| Accept / legitimize | **Yes.** Default is accept + log; "Reject" undoes it later | **Partial.** Baseline job marks existing access as legit | **Partial.** By workflow design | **Yes.** Approve in work item | Unclear | Unclear | No |
| Revert / auto-revoke | **Yes.** App-level revocation rules | **Yes.** Deprovision, or deprovision + re-create request | **Yes.** Workflow template revokes added entitlements | **Yes.** Rejected items are reversed | Unclear | Unclear | No |
| Trigger a review | **Yes.** Certify unmanaged accounts | No | **Yes.** Micro-certify via workflow | **Yes.** Native Change certification event | Unclear | Unclear | No |
| Notification | System Log events only | Unclear | Source-owner summary email (template) | Manager email (lifecycle event) | Unclear | Unclear | No |
| Watch-list settings | Per-app enable; "import all unmanaged" toggle | Per endpoint; **no per-entitlement exclusion** | Operations × attributes (AND) | Operations × attributes | Unclear | Unclear | n/a |
| Bundled with orphan detection | **Yes.** Same reconciliation feature ("unmanaged accounts") | Separate | **Yes.** Events fire for uncorrelated accounts too | Separate | ISPM bundles "orphaned access" | Separate | Separate |

### Per-vendor notes

**Okta OIG: Identity reconciliation (Early Access)**
- Compares downstream app state with what Okta assigned. It reports **unmanaged accounts** (not
  assigned by Okta, unknown, or status mismatch) and **entitlement drift**.
- The first import is the baseline. Detection is only as fresh as the admin-set import schedule.
- **Default: differences are accepted and logged.** "No automated access changes occur until an
  admin configures a revocation rule." App owners review drift, and unmanaged accounts can be
  certified. An optional weekly "Import all unmanaged accounts" setting (AD, O365, OPP, JDBC) catches
  deactivated or incomplete accounts, which are visible only in reports and System Log.
  [About identity reconciliation](https://help.okta.com/oie/en-us/content/topics/identity-governance/reconciliation/about-reconciliation.htm),
  [What's new in OIG](https://support.okta.com/help/s/article/what-s-new-in-okta-identity-governance)
- UI: App > Import tab > **Entitlements** sub-tab. Each diff row shows user, import time,
  additive/subtractive, entitlement, accepted/rejected, and decision maker. The list is sorted
  newest first. Accepted diffs can be **Rejected** (undone), and rejected ones show "View
  justification". Automated revocations are attributed to "Okta System". Everything is written to
  the System Log and a reconciliation report.
  [Review entitlements](https://help.okta.com/oie/en-us/content/topics/identity-governance/reconciliation/review-entitlements.htm)
- **Bundles orphan-style detection** ("unmanaged accounts") with drift in one feature.

**Saviynt EIC** (public knowledge base and forum)
- Configured per endpoint (Admin > Identity Repository > Security Systems > Endpoints): "Action for
  Out of Band Access Detection" = **Deprovision Access** or **Deprovision Access and Re-create Access
  Request**. The latter revokes the access, then routes it through a normal request.
  `RevokeOutOfBandAccessJob` runs from the Job Control Panel.
  [KB: Configuring detection of OOB access](https://forums.saviynt.com/t5/saviynt-knowledge-base/configuring-the-detection-of-out-of-band-access-for-endpoints/ta-p/30450)
- OOB = account-entitlement rows with no Saviynt task key. A **baseline job must run first**, or all
  pre-existing access gets revoked.
  [Out-of-band access detection and dummy task key](https://forums.saviynt.com/t5/identity-governance/out-of-band-access-detection-and-update-dummy-task-key/td-p/105375),
  [Query on OOB access](https://forums.saviynt.com/t5/identity-governance/query-on-out-of-band-access/m-p/58250)
- Limits:
  - Entitlement-only; accounts need an Actionable Analytics report.
  - **No per-entitlement or per-type exclusion.**
  - Reconcile can fight other tools: with "re-create", an externally removed entitlement gets a task
    to add it back.

  [Exclude entitlements from OOB detection](https://forums.saviynt.com/t5/identity-governance/exclude-entitlements-from-out-of-band-access-detection/m-p/75678),
  [OOB accounts](https://forums.saviynt.com/t5/identity-governance/how-to-configuring-the-detection-of-out-of-band-account-for/td-p/109962),
  [Endpoint OOB sync](https://forums.saviynt.com/t5/identity-governance/endpoint-out-of-band-sync/m-p/65492)
- Orphan detection is a separate feature.

**SailPoint ISC: Native Change Detection**
- Enabled per source under Account Management > Native Change Detection. The admin picks operations
  (create / update / delete) and the attributes to monitor (AND logic). The default is all
  entitlement attributes for all operations, and that default is required for the templates. An
  aggregation must run after enabling. Not available for Non-Employee sources; SAML JIT needs the
  API.
- Output: one event per changed account (Native Change Account Created / Updated / Deleted). The
  payload has entitlements added/removed and changed attributes. Events fire for **correlated and
  uncorrelated** accounts, so they partly overlap with orphans. Audit search names such as "Update
  Native Change Detected" are available.
- Remediation is through Workflows: templates **revoke newly added entitlements** and email the
  source owner a summary. Notify and micro-certification patterns are built as workflows. Delete has
  no template. There is no dedicated "OOB changes" screen.
  [Managing Native Change Detection](https://documentation.sailpoint.com/saas/help/sources/native_change_detection.html),
  [Developer forum: NCD](https://developer.sailpoint.com/discuss/t/native-change-detection/2014)

**SailPoint IdentityIQ: Native Change Detection**
- Per application, IIQ snapshots account attributes before aggregation and compares them after. The
  identity refresh then fires any **lifecycle event** or **certification event** of type Native
  Change.
- Built-in options:
  - Email the manager a description of the changes.
  - **Generate an approval work item per change.** "Any items rejected are undone / reversed and
    provisioned."
- The certification event does not need LCM.
  [IIQ native change detection](https://documentation.sailpoint.com/identityiq/help/application_configuration/native_change_detection.html),
  [Certification events](https://documentation.sailpoint.com/identityiq/help/certifications_and_access_reviews/certification_events.html),
  [Lifecycle events](https://documentation.sailpoint.com/identityiq/help/lifecycle_manager/lifecycle_events.html)

**Zluri**
- ISPM marketing claims detection of "identity drift", over-privileged accounts and orphaned access,
  plus continuous monitoring and closed-loop deprovisioning after reviews. There is no technical
  documentation of OOB detection, an admin list, or remediation choices: **Unclear**.
  [Zluri ISPM](https://www.zluri.com/products/identity-security-posture-management),
  [Zluri access reviews](https://www.zluri.com/access-reviews)

**Lumos**
- Content marketing discusses drift between reviews and console changes the tool "only learns about
  on its next sync". Lumos also markets agent-based (AI) drift flagging. We note this but **do not
  recommend it** (product constraint). No documented OOB feature: **Unclear**.
  [Detect privilege creep between reviews](https://www.lumos.com/identity-matters/identity-access-management/how-to-detect-privilege-creep-and-access-sprawl),
  [AWS Account Access Manager](https://www.lumos.com/blog/aws-account-access-manager)

**Microsoft Entra ID Governance**
- No OOB engine. Entra *is* the directory, so changes are logged rather than "detected".
- The **Application role assignment activity** workbook shows app-role changes not made through
  access packages, such as an admin assigning a user directly. It needs Log Analytics. Direct
  access-package assignments are logged as "Administrator directly assigns user to access package".
  There is no accept/revert or alerting built in.
  [Entitlement management reports](https://learn.microsoft.com/en-us/entra/id-governance/entitlement-management-reports)
- An account discovery capability surfaces "matched but unassigned" app users (in Entra but not
  assigned to the app), which is closer to orphan/unmanaged detection.
  [Entra blog: closing the identity visibility gap](https://techcommunity.microsoft.com/t5/microsoft-entra-blog/you-can-t-govern-what-you-can-t-see-closing-the-identity/ba-p/4507464),
  [Govern an application's existing users](https://learn.microsoft.com/entra/id-governance/identity-governance-applications-existing-users)

---

## Patterns worth adopting

**Nested entitlements**
1. **Parent/child links stored as data, shown on the entitlement detail.** Do this as SailPoint does,
   but render it properly: a List view (indented, depth badge) and a Graph view, plus "Parents" and
   "Children" counts in the header. Do not stop at a flat tab.
2. **Effective access with provenance.** On an identity's or account's access list, show
   inherited entitlements with a "via `<parent>`" chip and the path on hover. SailPoint's "Derived By:
   Inheritance" label is the right idea; apply it to access, not only to privilege level.
3. **Inherited risk/privilege = max(own, parents).** SailPoint's rule is simple and explainable.
   Show it as "High (inherited from X)".
4. **Two explicit relationship types instead of one.**
   - **Contains / implies** (hierarchy): read-only, comes from the source.
   - **Granted together** (Saviynt Entitlement Map style): provisioning tasks are created for the
     mapped items.

   Label them differently in the UI so admins know which one causes provisioning.
5. **Requests suppress redundant children.** If the requester already holds the parent, show the
   child as "Already included via `<parent>`" and disable it. ISC users complain this is missing.
6. **Reviews show inherited access, grouped under the parent and expandable.** The revoke action
   targets the grant that actually exists: the parent membership or the direct assignment. Tell the
   reviewer "Revoking removes access granted through `<parent>`". Entra's flatten-but-remove-direct-only
   behavior silently fails to remove nested access, and this avoids it.

**Out-of-band changes**
7. **A dedicated OOB Changes list per application and globally, as a diff log.** Okta's columns are
   a good baseline: identity, account, change (added/removed, before → after), detected on, status
   (Pending / Accepted / Reverted), decided by.
8. **Explicit decision per change, with justification.** The two actions are Accept (legitimize; it
   becomes managed access with a recorded reason) and Revert (creates a provisioning task). Okta's
   "Reject with justification" and IIQ's "rejected items are reversed" both validate this model.
9. **Per-app policy with three modes:** Log only (Okta default), Review (manual Accept/Revert), and
   Auto-revert, optionally scoped to privileged entitlements as in Okta's revocation rules.
   Saviynt's "revert and re-create request" is a useful fourth option: it reroutes the access through
   normal approval instead of just deleting it.
10. **Watch-list settings.** Let admins pick operations × attributes (SailPoint), and allow
    per-entitlement exclusions, which Saviynt lacks.
11. **Baseline step made visible.** "Detection starts after the next full sync" plus an explicit
    "Establish baseline" state. This avoids Saviynt's mass-revoke trap.
12. **Bell alert + owner digest.** Notify app owners of new OOB changes and digest auto-reverts.
    SailPoint and IIQ only email owners or managers from workflows.

## Gaps or differentiators for us

- **No vendor shows a hierarchy graph.** A List + Graph entitlement hierarchy, with an inheritance
  path on the identity's access, is a clear differentiator. Everyone else shows a flat tab or
  flattens silently.
- **No vendor enforces prerequisites cleanly.** A "Requires" relationship (a child is requestable
  only if the parent is held or requested in the same cart, auto-added with a visible note) would be
  unique outside IIQ's role model. It must be deterministic and explained inline.
- **SoD awareness of inheritance is undocumented everywhere.** If our SoD engine evaluates
  *effective* (inherited) entitlements and the violation shows the inheritance path ("Payments
  Approver via Finance-Admins"), that is a strong differentiator.
- **OOB as a first-class, reviewable screen.** Only Okta has one, and it is Early Access and buried
  under Import. A top-level OOB list with filters (app, change type, privileged, status) and bulk
  Accept/Revert would beat all six.
- **Keep OOB and orphans separate but linked.** Okta and SailPoint blur them. We should keep
  **orphan = unlinked account** in its own list. An OOB change on an orphan account should link to
  the orphan record ("Account not linked to an identity; link it first") instead of duplicating it.
- **Revert as a tracked provisioning task, not a silent job.** Saviynt's batch job gives no
  per-change visibility. Showing the revert task status inline in the OOB row (Pending → Completed or
  Failed) closes the loop.
- **Avoid "reconcile fights the app".** Give each row a clear "Accepted" state so later syncs don't
  re-flag it. Saviynt's re-create behavior can loop against other tools.
