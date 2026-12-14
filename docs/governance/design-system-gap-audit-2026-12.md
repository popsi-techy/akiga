# Design System Gap Audit — December 2026

Phase 1 of the Design System consistency fix. Nothing was changed in this phase. This report counts
the places where product screens in the prototype make their own spacing, layout and components
instead of taking them from the Design System.

**Scope.** It covers `apps/design-system/src/components/product/**` and `src/app/iga/**`:

- 472 `.tsx` files, about 99k lines
- 116 pages
- 100 DataTables
- 94 Design System components

The counts come from regex scans, so treat them as close rather than exact.

---

## Summary

| Area | What we found | Size |
|---|---|---|
| **Spacing between sections** | Drawers and modals use 6 different section gaps: 24, 20, 16, 12 and 6px, or none | 101 drawer/modal bodies |
| **Section headings** | 9 different type styles, each with its own gap below it | 170 headings |
| **Bordered panels** | Built by hand instead of using `Card`, with about 25 padding variants | ~250 panels vs 98 `Card` uses |
| **Form field gaps** | 9 different gaps between fields; `FormSection` is barely used | 5 files use `FormSection` |
| **Settings rows** | 7 hand-made copies of `SettingsRow`, no two alike | 7 files + 9 files with bare `Switch` rows |
| **Tables** | Rows are still clickable, layout is still auto, and the first column is sticky by default | 37 / 18 / 94 of 100 |
| **Hand-made controls** | Raw `<button>`s that imitate design-system controls | 229 in 100 files |
| **Components in the wrong place** | Generic components living in product folders, many duplicated | ~30 candidates, 10 duplicate groups |

### Root cause

The Design System has components, but it has **no layout rules for the space between them**.

- **Drawer and Modal set no gap.** The `Drawer` body (`Drawer.tsx:112`, `px-6 py-5`) and the `Modal`
  body pad their content but put no gap between sections. Every screen therefore picks its own.
- **Only two parts set vertical rhythm.** `FormSection` and `SettingsSection` do, and almost nothing
  uses them.
- **No check catches drift.** Nothing flags a hand-picked `space-y-*`, a raw `<button className="text-text-link">`, or
  a component defined in a product folder. Copy, type, icon and contrast have `check:*` scripts;
  layout has none.

---

## 1. Spacing and layout

### 1.1 Gap between sections in drawers and modals

| Gap | Count | Examples |
|---|---|---|
| 20px (`space-y-5`, `gap-5`) | 22 | `AddApplicationDrawer.tsx:95`, `ScheduleDrawer.tsx:156` |
| 16px (`space-y-4`, `gap-4`) | 19 | `AuditEntryDrawer.tsx:98`, `EditUserIdentityDrawer.tsx:167` |
| 24px (`space-y-6`, `gap-6`) | 7 | `RequestDetailsDrawer.tsx:69`, `OutOfBandResolveDrawer.tsx:911`, `OutOfBandEventDrawer.tsx:319` |
| 12px (`gap-3`) | 4 | `AssignImpactModal.tsx:79`, `PrerequisiteBackfillModal.tsx:96` |
| 6px | 1 | `ExternalIdentityActions.tsx:164` |
| none / custom body | ~48 | `ReportPreviewDrawer.tsx:148`; some add back their own `px-6 py-5` |

`DisableIdentityModal.tsx` disagrees with itself: it uses `gap-5` at line 293 and `gap-4` at line 434.

### 1.2 Section headings

There are 170 headings. They use 9 type styles:

| Style | Count | Gap below |
|---|---|---|
| `text-h5` | 57 | none ×47, `mb-2/3/4` |
| `text-body-sm-strong` | 42 | none ×26, `mb-2` ×15 |
| `text-body-strong` | 31 | none ×25, `mb-3` ×6 |
| `text-overline` | 23 | `mb-2` ×8, `mb-3` ×7, none ×7 |
| `h4` / `h3` / `h6` / `caption-strong` / `card-title` | 14 | mixed |

Seven local helpers each rebuild "heading + panel" a little differently:

- `OutOfBandResolveDrawer` `Section`
- `ExecutionHistoryTab` `SectionHeading`
- review-requests `DetailSection`
- `LevelDetailPanel` `Block`
- config-kit `ConfigSection`
- `AccountSettingsModal` `SettingsGroup`
- `OutOfBandEventDrawer` `section()`

### 1.3 Bordered panels

There are about 250 hand-built `rounded-* border border-border` panels, compared with 98 uses of
`<Card>`. They use about 25 padding variants. The most common are:

| Padding | Count |
|---|---|
| none | 103 |
| `px-3 py-2.5` | 30 |
| `p-4` | 18 |
| `px-4 py-3` | 14 |
| `p-3` | 14 |
| `px-4` | 9 |

### 1.4 Gaps between form fields

The gaps used, with counts:

| Gap | Count |
|---|---|
| `gap-4` | 15 |
| `space-y-5` | 14 |
| `space-y-4` | 13 |
| `space-y-3` | 5 |
| `gap-3` | 3 |
| `space-y-6` | 3 |
| others | 3 |

Only `FormSection` sets this gap (16px), and only 5 files use it.

### 1.5 Settings rows

The `settings/*` pages and `OutOfBandSettings` use the Design System Settings components correctly.

Seven files hand-build a copy of `SettingsRow`, and no two copies match:

- `AddUserIdentityDrawer.tsx:209`
- `ImportIdentitiesCsvModal.tsx:128`
- `ScheduleDrawer.tsx:254`
- `ProvisioningFailureModal.tsx:99`
- `CustomAttributeFields.tsx:93`
- `LifecycleOpConfig.tsx:143`
- `ReportConfigFields.tsx:459`

Nine more files place a `Switch` with no Settings row at all:

- `ApprovalLevelConfig`
- `NotificationConfig`
- `ParallelBranchConfig`
- `WaitForUserConfig`
- `WizardSteps`
- `ConnectionEventDrawer` (×3)
- `SchedulesScreen`
- `BrandingSettingsPage`

**Out-of-band detection drawer** (`OutOfBandEventDrawer.tsx`). Its rows are correct. Its sections
are not:

- It titles sections with a local `section()` (`body-sm-strong mb-2`), where every other settings
  screen uses `SettingsSection` (`text-h5 mb-4`).
- It spaces sections with a hand-picked `gap-6`.
- It uses `-mt-4` to undo that gap for the error line.

This is the top-bottom vs left-right drift that was reported.

### 1.6 Page headers

There are 24 list-page `<h1>`s:

- 17 hand-copy the `DirectoryListPage` header (`mb-5`, `mt-1 text-body`).
- 7 vary from it: `mb-6` ×2, `mb-3` ×1, `text-body-sm` description, `tracking-tight` on some.

Detail pages also vary. They switch between `text-h3` ×7 and `text-h4` ×3, sometimes within the
same flow (`workflows/[id]/page.tsx:85` vs `:135`).

---

## 2. Tables (DataTable)

| Finding | Count (of 100) | Rule it breaks |
|---|---|---|
| `stickyFirstColumn` on by default | 94 pin the first column | "Few tables still have first column fixed": the default is `true` (`DataTable.tsx:222`) |
| `layout="auto"` passed explicitly (the default is already `fixed`) | 18 | ADR / memory: fixed layout plus a width per column |
| `onRowClick`, so the whole row is clickable | 37 | ADR-0037: rows are not clickable; the first column is the link |
| `paginated={false}` | 2 | Footer rule (report preview is the only exception) |

**Sticky first column.** Every table pins its first column whenever it scrolls sideways. Only 6 opt
out:

- `OutOfBandResolveDrawer` ×3
- `OutOfBandSettings`
- `OwnershipTab`
- `PeerAccessMatrix`

We need to decide whether pinning is wanted at all, and if so, which tables should get it. It should
then be an explicit choice, not a default.

**Auto layout** (18 tables pass it explicitly; the list below also includes 14 that rely on the default, which is already `fixed`, so they are not a problem): `PreviewStep`, `SelectItemsStep` ×2, `EntityCatalogDrawer`,
`ExecutionHistoryTab`, `BaselineAccessTab`, `BaselineDrawer`, `DetailShell`, `OutOfBandChanges`,
`ProvisioningSetupTab`, `EmergencyAccessDetail` ×2, `EmergencyAccessListView`, `PeerAccessCompare`,
the reports (`AccessCertificationReport`, `ComplianceFrameworkWorkspace`, `RegisterView`,
`SodBreachesReport`), `audit/access-requests`, `approval-policies`, `workflows`, `birthright` ×2,
`peer-groups/[id]`, `AccessCertificationReview` ×2, `review-requests`, and 4 docs pages.

**Clickable rows** (37 tables). These include:

- the certifications reviews
- `AccountAccessTable`
- `AccountEntitlementTree` ×2
- `ApplicationInventoryTabs` ×2
- `EntitlementHierarchy`
- `EntityOwnersTab` ×2
- `OutOfBandChanges`
- `SodViolationsList`
- `ProvisioningTasksPage`
- the reports
- several `app/iga` list pages

---

## 3. Hand-made controls

The 229 raw `<button>` elements in product code fall into these groups:

| Kind | Count | Design System replacement |
|---|---|---|
| Icon-only buttons | 85 | `Button iconOnly` / `RowActions` (a dedicated icon button is missing) |
| Link-style text actions (`text-text-link hover:underline`) | 47 | `TextAction` (needs an `href` / inline variant) |
| Cards or tiles used as buttons | 28 | `RadioCardGroup` / `SelectableList` / `NavCard` |
| Full-width list-row buttons | 14 | `NavList` / `SelectableList` |
| Other | 55 | Case by case |

Other bypasses:

- **Password reveal.** Four files hand-roll a show/hide toggle: `ForgotPasswordFlow`,
  `AuthorizationDrawer`, `ScimInboundPanel`, `SsoOauthSettingsPage`. `Input` has `secret` only for
  read-only values.
- **Coloured text as status.** 76 uses of `text-danger|success|warning` across 46 files. Some are
  legitimate (validation messages); some are hand-rolled status labels.
- **Hard-coded hex colours.** Five files: `BrandingSettingsPage` ×5, `AccountSettingsModal` ×4, and
  one each in `ProductSidebar`, `NextStepsCard` and `ComplianceFrameworkWorkspace`. Branding is legitimate; the rest are not.
- **Arbitrary pixel widths.** 260 uses in 102 files (`w-[280px]` ×27, `w-[320px]` ×16,
  `w-[240px]` ×15, …). Most are table and drawer widths; they should come from a small set of size
  tokens.
- **Direct MUI imports in product code.** `Popover` ×4, `CircularProgress` ×4, `Menu`/`MenuItem` ×5,
  `Dialog` ×2 and others. Each should go through the Design System `Menu`, `Modal` and loading
  states.

---

## 4. Product components that belong in the Design System

Each candidate is listed with the number of product files that use it.

| Candidate | Uses | Verdict |
|---|---|---|
| Hover-card "Tip" shell: `IdentityTip`, `EntitlementTip`, `ApplicationTip`, `AccountTip`, `GovernanceTeamTip`, `AccessDetailsTip`, `SnapshotTip` | ~30 files | New Design System **InfoTip + HoverCard**. Each domain card keeps only its own data |
| Info-icon hints: `FieldHint` ×2, `Hint`, `CardInfo` (plus 2 copies inside the Design System: `StatTile`, `SetupProgress`) | 6 | Same **InfoTip** |
| Status → intent wrappers: `OobStatusChip`, `ReportStateChip` (9 uses), `SeverityChip` (7), `RequestStatusChip`, `SyncTypeChip`, … about 17 | 2–9 each | Add a mapped-status helper to `StatusChip`; the maps stay in product |
| Active/Inactive chip (`EntitlementStatusChip` + 7 inline copies) | 10 | `StatusChip` preset |
| `ApplicationCell` | 24 | Generic half to the Design System (`AppCell` with an `appType` prop) |
| Eyebrow label: `GroupLabel` + 3 identical `SectionLabel`s + `FieldLabel` | 8 | `FormSection` eyebrow label |
| Label/value rows: `Row` ×2, `Field`, `FactRow`, `Block` | 5 | `InfoRow` |
| Titled outlined panel: `OutOfBandResolveDrawer` `Section` + inline copies | 3+ | `Card` outlined/drawer density |
| `ToggleRow` ×2 | 2 | `SettingsRow` |
| config-kit `EmptyState`, `PlaceholderPage` | 4 | Existing `EmptyState` |
| `SingleSelectDrawer` | 4 | Existing `TableSelectDrawer` single mode |
| `ExportButton` (split) | 4 | Existing `SplitButton` |
| `RowLink` / `RowValue` | 3 | `TextAction` with `href` |
| `LastModified` | 4 | New `MetaStamp` (timestamp + tooltip) |
| Path trail: `ViaPath` + inline copies in `EffectiveAccessTab` and `AssignImpactModal` | 3 | New **PathTrail** |
| `LevelToggle` / `DependencyToggle` | 1 | New **CountToggle** |
| `GraphLegend` | 1 | New **Legend** (charts and canvases) |
| `Fact` + dot separator | 2 | New **MetaLine** |

**Stays in product** (domain-specific):

- `RiskScoreChip`
- `EntityAvatar`
- `PersonTip` / `ItemInfoTip` (data adapters)
- the `TableSelectDrawer` wrapper
- `NotInheritedChip`
- `GrantedFact`

---

## 5. Biggest offenders (by invented spacing and panels)

1. `reports/ComplianceFrameworkWorkspace.tsx`: 192 spacing utilities, 25 hand panels.
2. `app/iga/reviewer/sod-resolution-v3/[id]/page.tsx`: 110 utilities, 12 panels.
3. `automation/ExecutionHistoryTab.tsx`: 88 utilities, 13 panels, its own `SectionHeading`.
4. `app/iga/automation/workflows/[id]/builder/page.tsx`: 61 utilities, 18 panels.
5. `directory/OutOfBandResolveDrawer.tsx`: local `Section`, 3 non-sticky tables, `space-y-6`.
6. `directory/OutOfBandEventDrawer.tsx`: local section titles, `gap-6` with a `-mt-4` patch.
7. `directory/DisableIdentityModal.tsx`: two gaps in one file.
8. `directory/ConnectionEventDrawer.tsx`: three hand-rolled `Switch` rows.

---

## 6. Proposed next steps (phase 2 onward)

**Phase 2 — Decide the missing rules. Done 2026-12-14.**

The direction is a calm, compact feel in the spirit of Linear. It takes Linear's restraint, not its
look, and leaves the sidebar out of scope. Decisions:

| ADR | Decision |
|---|---|
| [0050](../architecture/decisions/0050-layout-spacing-ladder.md) | Spacing ladder: label 6 · helper 4 · list items 8 · fields 16 · drawer sections 16 · page blocks 24 |
| [0051](../architecture/decisions/0051-concentric-corner-radius.md) | Concentric corners: inner = outer − padding; framed Card panel 12 → 8 |
| [0052](../architecture/decisions/0052-drawer-and-modal-bodies-own-section-rhythm.md) | Drawer and Modal bodies are the stack; one DS `Section` replaces 7 local helpers |
| [0053](../architecture/decisions/0053-heading-scale.md) | Four heading roles; gap below = ½ line height (12 / 8 / 8) |
| [0054](../architecture/decisions/0054-fewer-boxes.md) | Group by space, not boxes; rows are 40px or 44px to match control heights |
| [0055](../architecture/decisions/0055-settings-rows-are-always-ds-settings.md) | Every label-and-control row is the DS Settings row |
| [0056](../architecture/decisions/0056-datatable-defaults.md) | DataTable: first column not pinned by default, fixed layout by default, `onRowClick` deprecated |
| [0057](../architecture/decisions/0057-quiet-colour.md) | Colour only carries meaning; everything else is neutral |

**Phase 3 — Move components.** Promote the 10 priority components above, starting with InfoTip +
HoverCard, the StatusChip map helper, the Section primitive, PathTrail and CountToggle.

**Phase 3 — Move components. Done 2026-12-14.** New in the design system:

- `Section`, `InfoTip`, `HoverCard`, `PathTrail`, `CountToggle`, `Legend` and `defineStatusChip`;
- a 16px Drawer and Modal body stack;
- a concentric framed-Card corner;
- DataTable no longer pins the first column by default.

The product's copies now use them.

**Phase 4 — Checks. Done 2026-12-14** ([ADR-0058](../architecture/decisions/0058-check-layout-gate-with-baseline.md)).

`npm run check:layout` checks 11 rules and runs in `prebuild` and `verify`. 466 existing hits live
in `scripts/layout-baseline.json`, which can only shrink: new drift fails, and `--update` locks in
each migration.

**Phase 5 — Migrate.** Move one area per push: Directory drawers first, then Out-of-Band,
Automation, Reports, and SoD.

*Progress.* Directory, first pass (done): 19 Drawer/Modal bodies dropped their hand-made stacks;
both out-of-band drawers moved onto DS Section (the `-mt-4` patch and `gap-6` gone); 9 ⓘ triggers
moved to InfoTip, 5 settings rows to SettingsRow, 2 Actions-column links to TextAction, and 4
headings onto the ADR-0053 roles. The hand-rolled-link rule now skips filled callouts and
icon-only buttons. Baseline 466 → 415. Left in Directory for a second pass, because each needs a
per-screen call: hand-built panels (22), status-text (17), row-click (14), auto-layout (3).

Reports (done): 5 drawer bodies, 7 ⓘ triggers, 11 links, 11 headings and the Schedule drawer's
Enabled row. TextAction gained an icon-less inline form for links inside a sentence. One heading
used `text-h6`, which is not in the type scale, so it rendered unstyled. Baseline 415 → 379. Left
for a second pass: hand-built panels (31), row-click (6), the evidence cell link that truncates, and
one hex colour.

Automation (done): 5 drawer bodies; three copies of a local SectionLabel now use config-kit's
GroupLabel, which moved onto the eyebrow role (text-overline, 8px below); 2 ⓘ triggers and 4
settings rows (both Add Fallback rows, Keep the Previous Identifiers, Unlimited Retries) moved to
SettingsRow; 5 links to TextAction; 6 headings, with builder h1s at text-h3 like other detail
pages. Baseline 379 → 356. Left: config-kit's ConfigSection (a hairline-divided builder group with
no DS equivalent yet), ExecutionHistoryTab's icon SectionHeading, hand-built panels (36),
status-text (18), row-click (3), auto-layout (3).

Certifications (done): 5 drawer bodies, the wizard ToggleRow (now SettingsRow with hint), 3 links
(Assignment Methods uses TextAction's new `controls` for aria-controls), and 6 headings (campaign
h1s at text-h3, wizard step titles at text-h5). Baseline 356 → 341. Left: hand-built panels (8),
row-click (5), auto-layout (2).

Remaining areas (done): 11 drawer bodies (audit, emergency, provisioning, review requests, SoD,
birthright, dashboard), 2 emergency ⓘ triggers, the provisioning-failure alert row, 16 links, and
23 headings. Every detail-page h1 is now text-h3, including DetailShell. Email template bodies are
exempt from the heading rule, because they preview an outgoing email. TextAction gained `pressed`
(aria-pressed). Baseline 341 → 279. drawer-body-gap, hand-built-settings-row and heading-role are
now at zero.

**Mechanical migration complete.** The 279 hits left need a decision for each screen:
hand-built panels (146), status-text (54), row-click (37), auto-layout (18), hex colour (12), local
section helpers (7: config-kit, icon headings, flow canvas), 4 links kept on purpose (audit
snapshot toggle, a truncating evidence cell, Branding's drop-state link, the value link on My
Assets), and SoD's blue status ⓘ.
