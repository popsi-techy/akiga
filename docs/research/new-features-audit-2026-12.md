# New Features Audit: December 2026

An audit, done as an administrator and as an end user, of the features built on 2026-12-07 and 08:
Out-of-Band Detection, Entitlement Hierarchy (nested entitlements), Workflow Versions and the access
request justification field (AttachmentTextArea). It was done in the running prototype on 2026-12-09.
Competitor evidence is in
[competitor-nested-entitlements-and-out-of-band.md](./competitor-nested-entitlements-and-out-of-band.md).

Severity: **High**: wrong, misleading, or blocks the task. **Medium**: costs the user time or trust.
**Low**: polish.

---

## 1. Out-of-Band Detection

Routes: Application › Reconciliation › Out-of-Band Changes and Configure › Out-of-Band Detection
(checked on Salesforce).

**What works**
- The list, the Resolve drawer and the decision flow hold together. A per-attribute Accept or Revert
  choice, Accept All and Revert All, a required justification, and a revert that becomes a tracked
  provisioning task are all present. After a revert the row reads Reverting, the tab count drops (7 → 6)
  and a confirmation says what happens next.
- `ValueChange` (old → new, "Empty" for a missing side) reads clearly.
- Settings are scoped per change type (attribute changes, accounts created or disabled, entitlements
  granted, revoked or created). There is an Attributes to Watch choice and a notification matrix.
- A bell alert links straight to the application's list.

**Findings**

| # | Sev | Finding |
|---|---|---|
| O1 | High | **Seed data contradicts itself.** Nathan Green's attribute change edits the Email from `j.doe@akiga.com` to `john.doe@akiga.com`, another person's address. It was "Detected At 11:11 AM" but "Found By Account Create · 11:31 AM": found 20 minutes after it was detected, and by an account-create sync for an attribute change. A reviewer would stop trusting the screen. |
| O2 | High | **No response policy.** Every change is held for manual review. Okta, Saviynt and SailPoint all offer at least Log Only versus Auto-Revert per application, and SailPoint IdentityIQ adds a review per change. Large apps will flood the list. |
| O3 | Medium | **No baseline step.** Saviynt warns that without a baseline run all existing access is revoked. The first sync after turning detection on will flag every existing difference, and the settings never say so. |
| O4 | Medium | **The Account column is too narrow.** The names and the line under them are cut to "ven…", "nath…", "No u…", so the most important column is unreadable. The date sits first and takes the space. |
| O5 | Medium | **The tab count and the list disagree.** "Out-of-Band Changes (7)" counts open changes, while the list shows all 12 with no status filter or segment. Either add Open / Resolved views or count what is listed. |
| O6 | Medium | **Missing decisions are not flagged.** Submitting with nothing chosen shows only "Enter a justification". The attributes left unchosen are not marked. |
| O7 | Low | **Console error.** A disabled button sits inside a Tooltip on the settings page (MUI warning, logged twice), so the tooltip never shows. |
| O8 | Low | **Label casing is mixed.** "Detect Out-of-Band Changes" is Title Case, but "Account attribute changes", "Accounts created" and the rest are sentence case. Under ADR-0028 switch labels are names, so Title Case. |
| O9 | Low | **The search placeholder is cut off** ("…e.g. Departme"). |
| O10 | Low | **The Account row repeats itself.** The drawer shows the same email as the name and again on the line under it. |
| O11 | Low | **The URL is wrong after Detection Settings.** It still reads `tab=reconciliation` on the Configure tab, so a refresh lands on the wrong tab. |

**What competitors do that we could adopt**
- An application-level response policy: **Log Only / Review / Auto-Revert** (Okta auto-revoke rules,
  Saviynt "Deprovision" vs "Deprovision and re-create request", SailPoint ISC workflows).
- A **baseline** step shown in settings before detection starts (Saviynt).
- **Exclusions**: entitlements or accounts never to flag (break-glass, service accounts). Saviynt's
  lack of this is a known complaint, so it would set us apart.
- A **cross-application view** of open changes for the security team. SailPoint and Okta surface
  these outside the per-app page; today ours exist only inside each application.
- **Keep orphan accounts separate.** Okta and SailPoint mix orphans into this feature. We should not,
  and should link to Orphan Accounts from an "Account Created" change that is not linked to any user
  identity.

---

## 2. Entitlement Hierarchy (nested entitlements)

Route: Entitlement › Hierarchy (checked on AWS PowerUserAccess). Global switch: Settings › Locale ›
Nested Entitlements.

**What works**
- The List / Graph switch, the Add Child split button and its menu (Add Parent, Add Requirement, Add
  Held-Together Link, each with a one-line meaning) are clear and well grouped.
- The graph opens the next level on demand with count toggles, and has a key.
- Separating "gives access" from "requires" and "held together" matches the best model in the market
  (only SailPoint IdentityIQ has prerequisites, and Saviynt separates its Entitlement Map).

**Findings**

| # | Sev | Finding |
|---|---|---|
| N1 | High | **The hierarchy changes nothing outside these pages.** The links are read only by the entitlement page and the app account's effective-access tree. Access requests, certifications and SoD ignore them. A requester can ask for ReadOnlyAccess while already holding AdministratorAccess. A reviewer revoking AdministratorAccess is not told it also removes PowerUserAccess and ReadOnlyAccess. SoD misses conflicts reached through a child. This is the gap the competitors leave open, so closing it would set us apart. |
| N2 | High | **Roles double-count nested access.** Technical role *DevOps Access* lists AdministratorAccess **and** PowerUserAccess, yet AdministratorAccess already gives PowerUserAccess. Nothing warns about the redundancy. |
| N3 | Medium | **Link direction is ambiguous in the list.** Both rows read "Gives Access To", one marked Parent and one Child, so the reader has to work out who gives to whom. Write the sentence instead ("AdministratorAccess gives access to this", "This gives access to ReadOnlyAccess") or use From / To columns. |
| N4 | Medium | **The graph has no arrowheads,** and only one of the two edges carries its "gives access" label, so direction relies on the left/right convention alone. |
| N5 | Medium | **The graph opens almost empty:** one card in a large canvas, with the next levels behind small count badges. Open the first level each way by default. |
| N6 | Medium | **The list shows only direct links.** Grandparents and grandchildren appear only in the graph. Add "via <parent>" rows, or an "Include Indirect" toggle, as the competitor report recommends. |
| N7 | Low | **Names are cut short in graph cards** ("PowerUserAcc…", "AdministratorAcc…") while the canvas has room. |
| N8 | Low | **Entitlement types are in capitals in the graph** ("GROUP", "PERMISSION"); the rest of the product uses a neutral type chip. |
| N9 | Low | **Overview names the links differently:** "Gets Access From" and "Gives Access To", split across two cards. The tab says Parent and Child. Use one vocabulary and keep both counts together. |
| N10 | Low | **`?tab=hierarchy` is ignored on load.** The page opens on Overview. |

---

## 3. Workflow Versions

Route: Automation › Workflows › Employee birthright.

**What works**: the Active version leads with its flow, and the other versions fold into an
Accordion whose summary reads "2 Drafts · 2 Inactive". The header has Deactivate and Edit Basic Details.

| # | Sev | Finding |
|---|---|---|
| W1 | High | **Edit on the Active version suggests editing what is running.** Version 3 reads "Activated On Jun 13 · Last Updated Aug 9": a live version was changed two months after it went live. Edit on an Active version should create a new draft, not change it in place. |
| W2 | Medium | **Two drafts at once (Version 4 and Version 5), with nothing saying which is current.** Activating Version 4 while Version 5 is newer gives no warning. |
| W3 | Medium | **Rows do not match ADR-0043.** The ADR promises each version's change note and who updated it, but rows show only dates. An Inactive version also does not say when it ran, from and to. |
| W4 | Low | **Preview uses the eye icon,** which product rule reserves for show/hide secrets and file preview. |
| W5 | Low | **Two edits near each other:** "Edit Basic Details" in the header and "Edit" on the version card. Name the second "Edit Flow". |

---

## 4. Access request justification (AttachmentTextArea)

Route: End user › Access Requests › New › Preview & Submit.

| # | Sev | Finding |
|---|---|---|
| A1 | High | **The text box renders in a monospace font.** A native `<textarea>` does not inherit the font; it needs `font-family: inherit`. |
| A2 | Medium | **The paperclip is a small grey icon in the bottom-right corner.** It is the only way to attach besides dragging, and is easy to miss. Give it the "Attach Files" text, or make it a visible link action. |
| A3 | Low | **A new rule appears with no source.** The banner says "Files are removed after 5 days if the request is not submitted". Confirm this is a real product rule before it reaches the real product. |

**Also noticed:** the end-user request pages showed the **admin** sidebar and a breadcrumb "Home" →
`/iga/dashboard`, where earlier this session they showed the End User navigation. This is worth
checking with the console switcher; it may be the signed-in persona rather than code.

---

## 5. Recommended order

1. **Fix what misleads:** O1 (seed data), A1 (font), W1 (Edit creates a draft), N3 and N4 (link direction).
2. **Make nesting matter:** N1. In requests, mark held children "Already included"; in reviews,
   show what a revoke also removes; make SoD include inherited access. Also N2 (redundancy warning).
3. **Out-of-band policy:** O2 and O3. Add a Log Only / Review / Auto-Revert policy per application, a
   baseline step and exclusions.
4. **Polish:** O4–O11, N5–N10, W2–W5, A2–A3.
