# Reports — feature design

> How the Reports module is built, what it does, and why it is shaped the way it is.
> Scope: `apps/design-system`. Paths below are relative to that package unless noted.

---

## 1. What Reports is

Reports is the surface where an operator answers three versions of one question about the
organisation's access:

1. **What does our access look like?** — *operational registers* (live, tabular answers).
2. **Can we prove it?** — *compliance evidence packages* (registers bound to a framework's
   clauses and sealed into an immutable, hashed artefact).
3. **Prove it again every quarter without being asked** — *schedules* (the machine that
   produces packages and report deliveries on a cadence).

These are treated as **one module, not three**, because a compliance package is literally a
set of operational registers sealed together, and a schedule is just that package produced
on a timer. The framing is stated verbatim at the top of `src/data/reports.ts`:

> "…one question asked at three altitudes — *what does our access look like*, *can we prove
> it*, and *prove it again every quarter without being asked* — and because a compliance
> package is literally a set of operational registers sealed together."

A fourth tab, **Custom**, exists for questions the catalogue does not cover. It is *not* a
second builder: it reads the existing **Governance Analytics V2** module rather than
re-implementing report authoring inside Reports.

---

## 2. Information architecture

### 2.1 One hub, four tabs, three detail routes

| Route | Renders | Purpose |
| --- | --- | --- |
| `/iga/reports` | `ReportsHubMainScreen` | The tabbed hub (Operational · Compliance · Custom · Schedules) |
| `/iga/reports/view/[id]` | `RegisterView` | One operational register |
| `/iga/reports/compliance/[id]` | `ComplianceFrameworkDetailView` | One framework's clause matrix + package history |
| `/iga/reports/schedules` | `SchedulesScreen` | Standalone Schedules page (same body as the hub tab) |

All four `page.tsx` files are thin `'use client'` wrappers that delegate to components in
`src/components/product/reports/`.

- The hub page wraps the screen in `React.Suspense` because `ReportsHubMainScreen` reads
  `useSearchParams` (`?tab=`), which opts the route into client rendering.
- The two detail routes **`notFound()` (404) when the entity is missing _or_ catalogued but
  not built** (no `href`). This is deliberate: on a compliance surface, *"this register found
  nothing"* and *"this register does not exist yet"* must not look the same. A card that would
  open a 404 is shown as **"Coming soon"** and disabled instead.

### 2.2 Tab state (`?tab=`)

`ReportsHubMainScreen` mirrors the active tab to the query string.

```
type HubSection = 'operational' | 'compliance' | 'custom' | 'schedules'
```

- `operational` is the default and **drops** the param (`q.delete('tab')`); the others
  `q.set('tab', next)`.
- Navigation uses `router.replace(url, { scroll: false })`, so tabs are linkable and
  reload-safe without scroll jumps.
- Deep links used across the app: `?tab=compliance`, `?tab=schedules`, `?tab=custom`,
  `?tab=operational` (breadcrumbs, the delivery popover's "All schedules" link, etc.).

### 2.3 Custom reports live in Governance Analytics V2

The Custom tab links into the V2 analytics module rather than hosting a builder:

- `/iga/governance-analytics-v2/create` → `ReportEditor`
- `/iga/governance-analytics-v2/report/[id]` → `ReportEditor reportId={id}`
- `/iga/governance-analytics-v2/templates` → template gallery

`ReportEditor` (`src/components/product/analytics/v2/ReportEditor.tsx`) imports the Reports
module's `ScheduleDrawer` and `CUSTOM_ANALYTICS_CRUMBS`, so a custom report's breadcrumb trail
reads **Reports → Custom reports**, keeping the (now-hidden) "Governance Analytics V2" name out
of the way.

---

## 3. Components (`src/components/product/reports/`)

Barrel `index.ts` exports: `ReportsHubMainScreen`, `ComplianceFrameworkDetailView`,
`RegisterView`, `OperationalReportsTab`, `CompliancePackagesTab`, `CustomAnalyticsTab`,
`SchedulesScreen`, `ScheduleDrawer`, `EvidenceGapDrawer`, `AttachEvidenceDrawer`,
`SealPackageModal`, `ReportStateChip`.

### 3.1 `ReportsHubMainScreen`
The hub shell: `<h1>Reports</h1>` + subtitle, then a DS `Tabs` strip with **live counts** —
Operational = `OPERATIONAL_REPORTS.length` (12), Compliance = `COMPLIANCE_FRAMEWORKS.length`
(3), Custom = `listReportsV2().length` (read in `useEffect` after mount to avoid an
SSR/localStorage mismatch), Schedules = `REPORT_SCHEDULES.length` (3). The body switches on
`section` between `OperationalReportsTab`, `CompliancePackagesTab`, `CustomAnalyticsTab`, and
`SchedulesBody`. The hub has no breadcrumb (`useSetBreadcrumbs(null)`).

### 3.2 `OperationalReportsTab`
Register catalogue. Search `Input` + `FilterButton`/`FilterDrawer` (multi-select **Category**,
options `access / identity / governance / security`, each with a live count; the button only
appears when more than one category is present). Below, a two-column grid of DS `NavCard`s: a
built register (`href`) shows its category tag and is clickable; an unbuilt one shows a
**"Coming soon"** tag and is disabled.

### 3.3 `CompliancePackagesTab`
Framework catalogue. Two-column `NavCard` grid. A built framework (`LiveFramework`) shows a
`ReportStateChip` for its **seal readiness** (`sealOutcome`) next to a `StatusChip` for the
framework version, and opens its detail view. Unbuilt frameworks are disabled, tagged
`[version, 'Coming soon']`.

### 3.4 `ComplianceFrameworkDetailView`
The richest screen, built on **`DetailShell`** (avatar `VerifiedUserOutlined`, title,
description, version chip). A **"Scope and limitations"** `InfoBanner` (with a "Know more"
`Modal`) sits above a **reporting-period** selector, which sits above three tabs (default
**Evidence reports**):

- **Evidence reports** — a `DataTable` of the registers rolled up from clauses
  (`EvidenceReport`): columns Report (avatar + name), Category, Clauses evidenced, Coverage
  (`ReportStateChip`). Own search + filter (Category + Coverage). Header action:
  **Seal package** → `SealPackageModal`.
- **Coverage & controls** — the clause matrix. Columns: Clause, Sub-clause, **Requirement
  (verbatim, never truncated)**, Ref, **Evidenced by** (a link to the register when built;
  plain text when bound-but-unbuilt; an em dash when nothing is bound), **Evidence status** (`ReportStateChip`, with a warning tooltip on `partial`).
  Filter: **Period** (single) + **Coverage** (multi).
- **Package history** — a `DataTable` of `SealedPackage`s: Package ID, Period covered, Sealed
  (datetime), Generated by, Trigger, **Seal** (`ReportStateChip`), download action. Own search
  + filter (Trigger + Seal state).

The period lives *above* the tabs because it governs both the matrix and the history. Sealing
was moved out of a former third tab into the header action — *"Sealing is an action, so it
lives in the header as an action; the tab it used to occupy was a page you had to visit to
press a button."*

### 3.5 `RegisterView`
One operational register, built on **`DetailShell`** (avatar `AssessmentOutlined`).

- If `buildRegister(id)` reports `unavailable`, it renders a **"Nothing to report"** panel with
  the reason instead of an empty table.
- Otherwise: an optional collapsible **Evidence header** (only when `register.provenance`),
  then a toolbar — search (any value in any column), a **Period** `FilterButton`,
  `ReportDeliveryButton`, and a **Download CSV** primary button (toast stub, disabled when
  empty) — then a `DataTable` derived from `data.columns` / `data.rows`.
- Rows/columns are built in a `useEffect` after mount (they derive from localStorage-backed
  stores), so the table shows a loading state until `data` resolves.
- Mounts a `ScheduleDrawer` in `mode="report"` seeded from the register.

### 3.6 `SchedulesScreen` / `SchedulesBody`
`SchedulesBody({ customReports })` is the reusable toolbar + table + drawer with no page
heading — used both as the hub's Schedules tab and inside the standalone page.
`SchedulesScreen` wraps it with an `<h1>Schedules</h1>`, subtitle, and breadcrumbs.

- Table source: **`HUB_REPORT_SCHEDULES`** = package subscriptions **+** report deliveries.
- Columns: Schedule (avatar + name + frameworkLabel), Cadence (+ `covers` sub-line), Next run
  (datetime + timezone), Recipients (mail icon + first + "+N"), **Last run**
  (`ReportStateChip`), **State** (`ReportStateChip`), and a row-actions `Menu`
  (Run now / Edit / Pause | Resume — toast stubs except Edit, which opens the drawer).
- **Two states per row** is the load-bearing idea: *"**Last run** is what happened; **State**
  is whether it will fire again. 'Enabled, last run skipped' is a live subscription that
  quietly produced nothing."*
- Toolbar: search, `FilterButton` (Cadence + Last run + State), and two create actions —
  **Schedule report** (`mode:'report'`) and **New subscription** (`mode:'subscription'`).

### 3.7 `ScheduleDrawer`
New/edit form for a subscription or a report delivery. Fields: Name; (report mode) Report
source; a target Select (framework template in subscription mode, register/custom report in
report mode); **Cadence**; **Period covered**; **Timezone**; Recipients; and an **Enabled**
`Switch` (*"A disabled subscription keeps its settings and stops firing"*). Re-seeds on each
open; Save is a toast stub. Core rule: the window is chosen as a **rule**
("previous calendar quarter"), never two fixed dates — *"storing the rule is what makes the
same subscription produce the right window every time it fires."*

### 3.8 `ReportDeliveryButton`
The toolbar control for a report's email delivery (used in `RegisterView`). Reads
`deliverySchedulesForReport(target, targetId)`:

- **None** → a secondary **Schedule delivery** button.
- **Some** → a status button ("`{cadence} delivery`" for one, "`N deliveries`" otherwise) that
  opens a `Popover` listing each schedule's Next run / Last run / State, a link to
  `?tab=schedules`, and a Schedule-delivery action to add another.

It intentionally replaced a persistent panel: *"Scheduling email delivery is a set-once,
glance-rarely job… so the schedule does not get a persistent block above [the table]."*

### 3.9 `ReportStateChip`
The **single** place any domain state becomes a coloured chip. It looks up `REPORT_STATE[state]`
and renders a DS `StatusChip`. It exists so a status can't be amber in one table and grey in
another: *"The mapping is a fact about the domain, so it lives with the domain (`REPORT_STATE`)
and this component is the only thing that reads it."*

### 3.10 `AttachEvidenceDrawer`
Binds evidence to one clause without leaving the matrix. Shows the requirement verbatim, then
two **multi-select** lists — **Operational registers** (only *built* ones, because "an option
that can never be picked is a dead row") and **Custom analytics** (available templates).
Multi-select because a clause can be answered by two registers together. Save is a toast stub.

### 3.11 `SealPackageModal`
The one irreversible action. Pre-seal, it shows the framework/version, period, the outcome it
**would** seal as (`sealOutcome`), an "X of Y clauses evidenced" count, a gap warning when
`partial + notEvidenced > 0`, and the full scope statement. Sealing generates a `PKG-…` id and
a deterministic digest (an FNV-style stand-in for SHA-256), then shows the sealed view with the
**full, untruncated digest** and a copy button. **Gaps do not block sealing** — *"an honest
partial with the gaps named inside it is worth more to an assessor than a missing artefact."*

### 3.12 Latent / dead code (flagged)
- **`EvidenceGapDrawer`** — a pre-audit gap resolver; exported from the barrel but **never
  mounted** by any component.
- **`ReportsSchedulesRail`** — a narrow "next run" rail; **not exported and unreferenced**
  (a superseded hub-layout artifact).
- Data helpers `reportsAttention`, `latestSealedPackage`, `nextScheduledRun`,
  `schedulesForFramework` have no live consumer in the current tabs — they appear to be for a
  planned **hub attention/summary surface** that isn't wired up yet.

---

## 4. Data model

Two seed modules back the feature; a third (V2 analytics) is read for custom reports.

### 4.1 `src/data/reports.ts` (seed; no store yet except a schedule's `enabled`)

**States** — one canonical table so intents can't drift (and so a status never spends brand
orange; `partial` is amber = "attention, not failure"):

```ts
type ReportState =
  | 'launched' | 'completed' | 'failed'          // operational runs
  | 'evidenced' | 'partial' | 'notEvidenced'     // compliance evidence
  | 'enabled' | 'paused' | 'skipped' | 'neverRun'// schedules
  | 'comingSoon'                                  // catalogued, not built

const REPORT_STATE: Record<ReportState, { label: string; intent: StatusIntent }>
// launched→info, completed→success, failed→danger, evidenced→success, partial→warning,
// notEvidenced→danger, enabled→success, paused→neutral, skipped→warning,
// neverRun→neutral, comingSoon→neutral
```

**Operational registers:**

```ts
type ReportCategory = 'access' | 'identity' | 'governance' | 'security'
const REPORT_CATEGORY_LABEL: Record<ReportCategory, string>

interface OperationalReport {
  id: string
  name: string
  description: string
  category: ReportCategory
  href?: string        // absent = catalogued but not built ("Coming soon")
  rows?: number        // rows the last run returned
  provenance?: boolean // whether the view carries an evidence header
}
const OPERATIONAL_REPORTS: OperationalReport[] // 12 entries
```

Only **2 of 12 are built**: `access-assignment-register` (169 rows, `provenance: true`) and
`access-certification` (24 rows). The other ten are catalogued as "Coming soon".

**Compliance:**

```ts
interface ComplianceFramework {
  id: string; name: string; version: string; description: string
  href?: string; clausesInScope?: number
}
const COMPLIANCE_FRAMEWORKS: ComplianceFramework[] // 3; sama-csf and iso-27001 are built

interface ComplianceClause {
  id: string; clause: string; subClause: string
  requirement: string          // verbatim
  ref: string
  evidencedBy?: string         // register name
  evidencedById?: string       // register id (to open it)
  state: 'evidenced' | 'partial' | 'notEvidenced'
}
const SAMA_CLAUSES: ComplianceClause[] // 10 rows

interface SealedPackage {
  id: string; frameworkId: string; periodFrom: string; periodTo: string
  sealedAt: string; generatedBy: string
  trigger: 'Manual' | 'Scheduled'
  sha256: string               // shown in full — the reference an assessor quotes back
  state: 'evidenced' | 'partial' | 'notEvidenced'
}
const SEALED_PACKAGES: SealedPackage[] // 3 sama-csf and 1 iso-27001, all 'partial'
```

**ISO/IEC 27001** (`unmapped: true`) uses the same page with reports in place of control
considerations: the evidence is not mapped to Annex A, so nothing on the page may name or imply a
control. Its reports (`PackageReportList`) are a plain list in Report ID order, not grouped, since
any grouping would read as the standard's own. Each is the same `ReportEvidenceCard` the SAMA page
uses, with a chip saying whether it is in the package for the scope: Included in Package, or Left
Out of Package with a note saying it has no data in the scope and what completes it.

Evidence rules (`reportEvidence`, both frameworks): a report is `data`, `noneFound` or `missing` for
a scope. Reports that look for problems (SoD Breaches, Orphan and Dormant Accounts, Access Exceptions
and Open Items) are evidence even when empty, as long as the check was running: the package holds
them as "None found". Any other empty report is left out, with a step that is possible for a period
already over. Previews show only the scope's rows (`registerInScope`). A generated package records
its reports (`SealedPackage.reports`); Package Details reads that record, never the selected scope.

Derived compliance helpers: `clauseCoverage`, `evidenceGaps` (partial counts as a gap because
it "reads as answered right up until someone checks"), `sealOutcome`, `scopeOfEvidence` (a
single `{ summary, full }` disclaimer used by *both* the framework banner and the seal modal so
the wording can't diverge), `packagesForFramework`, `latestSealedPackage`.

**Schedules:**

```ts
type Cadence = 'Daily' | 'Weekly' | 'Monthly' | 'Quarterly' | 'Annual'

interface ReportSchedule {          // package subscriptions
  id; name; frameworkId; frameworkLabel
  cadence: Cadence
  covers: string        // window as a RULE, not dates
  timezone: string
  lastRunAt?: string
  lastRunState: 'completed' | 'failed' | 'skipped' | 'neverRun'
  nextRunAt: string
  enabled: boolean
  recipients: string[]
}
const REPORT_SCHEDULES: ReportSchedule[] // 3

type ReportDeliveryTarget = 'operational' | 'custom'
interface ReportDeliverySchedule {  // email delivery of a register/custom report
  id; name; target: ReportDeliveryTarget; targetId: string
  cadence; covers; timezone; lastRunAt?; lastRunState; nextRunAt; enabled; recipients
}
const REPORT_DELIVERY_SCHEDULES: ReportDeliverySchedule[] // 3

const HUB_REPORT_SCHEDULES = [...REPORT_SCHEDULES, ...deliverySchedulesAsHubRows()]
deliverySchedulesForReport(target, targetId): ReportDeliverySchedule[]
isReportDeliveryScheduleId(id): boolean
nextScheduledRun(schedules?): ReportSchedule | null // earliest nextRunAt among ENABLED only
```

Option lists for the drawer: `CADENCE_OPTIONS`, `COVERS_OPTIONS`
("Previous calendar quarter/month/year", "Last 30 days", "Year to date"), `TIMEZONE_OPTIONS`.

### 4.2 `src/data/report-registers.ts` — registers are **derived, not seeded**

> "A register is not a dataset of its own — it is a question asked of the identities, accounts,
> entitlements, campaigns and requests the product already holds… Deriving them means a
> register is always true."

```ts
interface RegisterColumn { id; header; width?; align?: 'left'|'right'; state?: boolean }
type RegisterRow = { id: string } & Record<string, string | number | ReportState>
interface RegisterData { columns: RegisterColumn[]; rows: RegisterRow[]; unavailable?: string }
```

- `accessAssignments()` reads the Directory (`listAppAccounts` / `getAppAccountDetail`) — one
  row per entitlement, with a risk band (≥70 High, ≥40 Medium, else Low) and Orphaned/Active
  status.
- `certificationCampaigns()` maps `listCertifications()`.
- `buildRegister(id)` returns the matching builder's data, or
  `{ columns: [], rows: [], unavailable: 'This register is catalogued but not yet built.' }`.
  **"Unavailable" means there is no derivation for that id** (it's a Coming-soon catalogue
  entry) — which is why `RegisterView` shows a reason panel, not an empty table.

**Evidence header** — `evidenceHeader({...})` returns 11 provenance rows (Report, Definition
version `1.0.0`, Period, As-of requested/effective, Evidence source, **Kind of records**
= "Current records", Source data currency, Rows shown, Rendered at, **Sealed** = "No — this is
an unsealed on-screen render, not a filed artefact"). The two load-bearing lines are *Kind of
records* (current, not reconstructed as-of a date) and *Sealed* (a render, not an artefact).

### 4.3 Custom reports — `src/data/governance-analytics-v2.ts` (read by the hub)

`ReportV2` (`{ id, name, description, organization, timelineId, sections, createdBy,
createdAt, updatedAt, status: 'draft' | 'ready' }`), a localStorage-backed store
(`listReportsV2`, `getReportV2`, `createReportV2`, `updateReportV2`, seeded with `gar-sample`
"Access Posture — Engineering"), and `REPORT_TEMPLATES_V2` (used by `AttachEvidenceDrawer`).

---

## 5. Key concepts

- **Registers vs evidence packages vs custom reports.** Registers are live-derived tabular
  answers about current access; evidence packages bind registers to framework clauses and can
  be *sealed* into an immutable, hashed artefact for a period; custom reports are ad-hoc
  analytics for questions the catalogue doesn't cover.
- **Evidence header / "unsealed render".** A collapsible provenance block atop
  provenance-bearing registers. It exists to stop over-reading the data: the rows are *current
  records* read live (not reconstructed as-of the requested date), and the screen is an
  **unsealed on-screen render, not a filed artefact**.
- **Sealing.** Snapshots + hashes a package for a window. Irreversible. Seals as
  `evidenced` / `partial` / `notEvidenced`; **gaps never block a seal** — they are named
  inside the artefact. Produces a `PKG-…` id and a full digest an assessor quotes back.
- **Scheduling.** Two kinds share the Schedules table: *package subscriptions* (seal a package
  on a cadence and mail a link) and *report deliveries* (email a register or custom report).
  Both store the window as a **rule**, so the correct period is recomputed on every firing.
  Every row carries two independent states — **Last run** (what happened) and **State**
  (whether it will fire again).
- **Coming soon, not 404.** Catalogued-but-unbuilt registers/frameworks are disabled cards, and
  their detail routes 404, so "found nothing" is never confused with "doesn't exist yet".

---

## 6. Cross-cutting Design-System reuse

- **`DataTable`** — clause matrix, package history, evidence reports, schedules, register rows,
  custom reports. Uses `Column<T>` (`render`, `value`, `width`, `wrap`, `align`, `sortable`),
  `fillHeight`, `layout="fixed"`, empty-state copy, `onRowClick`, `loading`.
- **`DetailShell`** (`src/components/product/directory/DetailShell.tsx`) — both detail views
  (Register, Framework) reuse the product's one detail frame (`avatar`, `title`, `description`,
  `chips`, `tabs`, `tab`, `onTab`) rather than hand-rolling a header.
- **`FilterButton` / `FilterDrawer`** — the single filter surface everywhere; single-select
  groups (e.g. Period) coerce to "last box ticked wins"; `renderStatus` previews the resulting
  count or resolved dates.
- **`StatusChip` / `ReportStateChip`** — all domain states go through `REPORT_STATE` via
  `ReportStateChip`; `StatusChip` is used directly for framework versions and categories.
- **`Tabs`** — the hub sections and the DetailShell tab strips.
- **Others** — `NavCard` (catalogue cards), `InfoBanner` + `Modal` (scope), `Drawer`
  (schedule/attach/gap), `Select` / `Input` / `Switch` (forms), `Menu` (row actions),
  `InfoRow` / `InfoRowGroup` (seal modal), `Avatar`, `Tooltip`, `useToast`, MUI `Popover`
  (delivery button).
- **Breadcrumbs** — `useSetBreadcrumbs` (`src/lib/breadcrumb.tsx`). Hub = `null`; Register =
  `[Reports, Operational, name]`; Framework = `[Reports, Compliance Reports, name]`;
  Schedules = `[Reports, Schedules]`; custom-report editor uses `CUSTOM_ANALYTICS_CRUMBS`.

---

## 7. Notable design decisions (quotable rationale)

- **Three altitudes, one module** — registers, packages and schedules are the same question at
  different zoom levels (`reports.ts` header).
- **Registers are derived, so they are always true** — no separate dataset to fall out of sync
  (`report-registers.ts` header).
- **Single source for state colour** — `REPORT_STATE` + `ReportStateChip`, so "Partial" is never
  amber here and grey there.
- **Single source for disclaimer wording** — `scopeOfEvidence`, shared by the framework banner
  and the seal modal ("a disclaimer worded two ways means neither").
- **Seal as partial, with gaps named inside** — an honest partial beats a missing artefact.
- **Store the window as a rule** — a subscription computes the right period on every firing.
- **Coming soon ≠ 404 ≠ empty** — three distinct states kept visibly distinct.
- **Sealing is an action, not a page** — it lives in the framework header, not a former tab.
- **Delivery is set-once** — a toolbar button + popover, not a persistent panel.

---

## 8. Known gaps / follow-ups

- No persistence for schedules, sealing, attach-evidence, or CSV/PDF export — these are toast
  or in-memory stubs today (only a schedule's `enabled` flag is stored).
- `EvidenceGapDrawer` and `ReportsSchedulesRail` are built but unmounted; `reportsAttention`
  and related helpers have no live consumer — evidence of a planned hub attention/summary
  surface not yet wired up.
- 10 of 12 registers and 1 of 3 frameworks are catalogue-only ("Coming soon").
