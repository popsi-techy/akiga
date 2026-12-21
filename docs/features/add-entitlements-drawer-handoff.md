# Design Handoff — Add Entitlements Drawer

**Component:** `EntityCatalogDrawer` (request mode)
**Source:** `apps/design-system/src/components/product/automation/EntityCatalogDrawer.tsx`
**Used in:** Access Request → Select Items step (`components/product/access-requests/SelectItemsStep.tsx`)
**Last updated:** 2026-12-21

---

## 1. Purpose

One drawer that lets a person do both of these in a single selection:

1. **Request new access**: any requestable entitlement, across all applications.
2. **Extend access they already hold**: push out the end date of temporary access.

The person sets the access duration on the row where they pick it, so there is no second step for durations (PDR-0016).

> The same component has an admin variant, **Add Apps & Entitlements** (Automation, Birthright, Emergency Access, SoD rulesets), with an Apps → Entitlements flow. That variant is out of scope here; see §10.

---

## 2. Entry points

| Where | Trigger | Opens with |
|---|---|---|
| Select Items step, empty state | **Add Entitlements** button (secondary, `+` icon) under "No Entitlements Selected" | Nothing pre-selected |
| Select Items step, with items | **Add Entitlements** button above the items table | The request's current items pre-selected, each on its own tab |

---

## 3. Anatomy

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ [icon] Add Entitlements                                                  [×] │  Header
│        Request new access, or extend what is already held.                   │
├────────────────────────────────────────────────────────┬─────────────────────┤
│ [ New Entitlements (n) | Extend Current Entitlements (n) ]         │ Selected            │
│                                                        │ n entitlements …    │
│ [🔍 Search by name e.g. Journal Post ] [⚙ Filter]      │           Clear All │
│ ┌────────────────────────────────────────────────────┐ │ ─────────────────── │
│ │ n selected (Select all N)                      [×] │ │ New Access (n) Clear│
│ │ ☐ Entitlement      Application    Access Duration  │ │  [logo] Name     [×]│
│ │ ☐ [U] User ⓘ       [G] Google …   [Permanent  📅]  │ │         App         │
│ │ …                                                  │ │                     │
│ │ [25 ▾]                          1–25 of N   ‹  ›   │ │ ─────────────────── │
│ └────────────────────────────────────────────────────┘ │ Extensions (n) Clear│
│                                                        │  None selected.     │
├────────────────────────────────────────────────────────┴─────────────────────┤
│                                                     [Cancel]  [Save (n)]     │  Footer
└──────────────────────────────────────────────────────────────────────────────┘
```

### Dimensions

| Part | Value |
|---|---|
| Drawer width | **1080px** with the Access Duration column (request flow); 860px without it |
| Drawer padding | Off (`disablePadding`); each pane sets its own |
| Main pane padding | 24px horizontal, 20px vertical (`px-6 py-5`) |
| Selected pane | **280px** fixed, 1px left border (`border-border`), 24px / 20px padding |
| Gap between tab switch, search row and table | 12px (`gap-3`), then 12px (`mb-3`) above the table |
| Search input | **400px** wide (the standard list search width), `max-w-full` |
| Search ↔ Filter gap | 8px (`gap-2`) |
| Table | Fills the remaining height (`fillHeight`); the body scrolls with a sticky header |
| Rows per page | 25 by default |

---

## 4. Header

| Element | Spec |
|---|---|
| Icon | `AppsOutlined`, 22px, `--ds-color-brand-primary`, in the Drawer's icon tile |
| Title | **Add Entitlements** |
| Subtitle | *Request new access, or extend what is already held.* |
| Close | The Drawer's × button. Closing discards the picks since the last Save. |

No info banner in request mode: the two tab names say what each table is for.

---

## 5. Tab switch

DS **SegmentedControl**, `variant="compact"`, full width, `aria-label="What to add"`. The selected option has the inverse (navy) fill.

| Option | Count suffix |
|---|---|
| **New Access** | `(n)` once ≥ 1 is picked on this tab |
| **Extend Current Entitlements** | `(n)` once ≥ 1 is picked on this tab |

It opens on **New Access** every time.

---

## 6. Search and filter row

| Element | Spec |
|---|---|
| Search | DS **Input**, 400px, `SearchOutlined` 18px start adornment. Placeholder: *Search by name e.g. Journal Post* |
| Search matches | **New Access:** entitlement name, description, application name. **Extend:** entitlement name, application name. |
| Filter | DS **FilterPopover**, the same "Filter" button as the list pages, with one group, **Application** |
| Filter options | Each application in that tab's rows, once, A–Z, with its logo (`ApplicationIcon`). The group has its own search box, *Search applications*. Multi-select. |
| Filter scope | Separate per tab. The New Access filter lists every requestable app; the Extend filter lists only apps the person already holds access in. |
| Combination | Search AND Application filter |

---

## 7. Tables

Both tables use DS **DataTable**: selectable, sticky header, and the last column pinned (`stickyLastColumn`) so Access Duration stays visible when the table scrolls sideways.

### 7a. New Access

Shows every requestable entitlement across all applications, **minus what the person already holds**, since asking for held access again does nothing.

| Column | Width | Content | Sortable |
|---|---|---|---|
| ☐ | DS default | Row checkbox. The header checkbox selects the page; the toolbar offers *Select all N*. | — |
| **Entitlement** | auto | Entitlement letter avatar (square, `EntityAvatar kind="entitlement"`) + name + ⓘ info tip (`EntitlementNameWithInfo`: description, risk, application) | Yes |
| **Application** | auto | `ApplicationCell`: vendor logo + name | Yes |
| **Access Duration** | 184px, pinned | `DurationControl`: DS **DatePicker** with *Permanent* allowed. Shows "Permanent" or the chosen date. | — |

### 7b. Extend Current Entitlements

Shows what the person holds today, **ending soonest first**; permanent access goes last.

| Column | Width | Content | Sortable |
|---|---|---|---|
| ☐ | DS default | Disabled for permanent access. Tooltip: *This access is permanent, so there is nothing to extend.* | — |
| **Entitlement** | auto | Same as 7a; the description comes from the catalog | Yes |
| **Application** | 164px | `ApplicationCell` | Yes |
| **Currently Ends** | 152px | A date (`formatDate`) or "Permanent" | Yes |
| **Access Duration** | 184px, pinned | `DurationControl`, labelled *Extend until* for screen readers; earliest date = the current end | — |

The selection strip is off on this table (`selectionStrip={false}`).

### Selection behavior

- **Setting a duration on a row picks that row.** Nobody has to set a date and then also tick the box.
- Selection is kept across search, filter and pagination.
- Unticking a row keeps its duration, so ticking it again restores it.
- **A pick with no catalog row** (for example, a draft item whose entitlement is no longer requestable) still counts in "n selected", shows in the panel under New Access, and is kept on Save. The table count, the panel and Save always agree, and nothing is dropped silently. Remove it from the panel with ×.

---

## 8. Selected panel

DS **SelectionPanel**, split into two equal-height parts (`split`).

| Part | Header | Item | Group action |
|---|---|---|---|
| Top | **Selected** + *n entitlements selected* | — | **Clear All** (text action, brand) |
| **New Access (n)** | Group label + count | App logo · **Entitlement name** · app name underneath · × remove | **Clear** |
| **Extensions (n)** | Group label + count | Same as above | **Clear** |

The entitlement name leads, because an app name in front of it pushed the entitlement out of the 280px panel.

**Empty:** *Nothing Selected Yet*, with *Select entitlements and they will appear here.* An empty group shows *None selected.*

---

## 9. Footer

| Button | Spec |
|---|---|
| **Cancel** | Secondary. Closes without applying. |
| **Save (n)** | Primary. `n` = total picks across both tabs. **Disabled** at 0, which also drops the count. Applies the picks and closes. |

On Save, the request's item list becomes the picks, with the durations set in the drawer, and the applications follow.

---

## 10. States

| State | What shows |
|---|---|
| Default | New Access tab, nothing picked, Save disabled |
| Re-opened with items | Each item pre-selected on its tab, durations kept |
| No search/filter match (New) | Table empty state: **No Entitlements**, *No entitlements match your search.* |
| No search/filter match (Extend) | **No Matching Entitlements**, *Try a different search.* |
| Person holds nothing | Extend tab: **No Current Access**, *There are no entitlements to extend.* |
| Permanent held access | Row shown, checkbox disabled with the tooltip from 7b |

**Admin variant, for reference only:** the title is *Add Apps & Entitlements* (subtitle *Pick apps, then choose their entitlements.*), 860px wide, with tabs **Apps** (2-column selectable app cards; picking an app = baseline access) and **Entitlements** (empty state *Select Apps First*), plus an info note. It has no duration column, no Extend tab and no Application filter.

---

## 11. Copy

All names are Title Case and contraction-free (enforced by `npm run check:copy`).

| Key | Text |
|---|---|
| Title | Add Entitlements |
| Subtitle | Request new access, or extend what is already held. |
| Tabs | New Entitlements · Extend Current Entitlements |
| Search placeholder | Search by name e.g. Journal Post |
| Filter button | Filter |
| Filter group / search | Application · Search applications |
| Columns | Entitlement · Application · Currently Ends · Access Duration |
| Disabled row tip | This access is permanent, so there is nothing to extend. |
| Panel | Selected · New Access · Extensions · Clear All · Clear |
| Panel empty | Nothing Selected Yet · Select entitlements and they will appear here. |
| Footer | Cancel · Save (n) |

---

## 12. Components and tokens

Only DS components are used; nothing in this drawer is one-off.

| Role | Component |
|---|---|
| Shell | `Drawer` (`icon`, `title`, `subtitle`, `footer`, `disablePadding`, `width`) |
| Tabs | `SegmentedControl` (`variant="compact"`) |
| Search | `Input` + `SearchOutlined` |
| Filter | `FilterPopover` (FilterGroup `app`) |
| Tables | `DataTable` (`selectable`, `fillHeight`, `stickyLastColumn`, `rowSelectDisabledReason`) |
| Entitlement cell | `EntityAvatar` + `EntitlementNameWithInfo` |
| Application cell / icon | `ApplicationCell`, `ApplicationIcon` |
| Duration | `DatePicker` (`allowPermanent`) via `DurationControl` |
| Right panel | `SelectionPanel` (`split`, `groups`, `onRemoveGroup`) |
| Footer | `Button` (secondary + primary) |

Color, spacing and type come from DS tokens only: `border-border`, `text-text-primary/secondary`, `--ds-color-brand-primary`, `text-body-sm`, `text-caption`.

---

## 13. Accessibility

- The tab switch is a radio group labelled "What to add".
- Row checkboxes are real controls. A disabled row explains why in a tooltip.
- The duration picker's accessible name includes the entitlement: "Access duration for User", or "Extend until for User" on the Extend tab.
- The filter popover focuses its search on open.
- The Esc key and the × button close the drawer; focus returns to the trigger (Drawer default).

---

## 14. Open items for review

1. **Filter by risk?** Each entitlement already carries a risk score (in the ⓘ tip). A Risk filter group could sit next to Application in the same popover.
2. **Wide catalogs.** New Access lists over 1,100 rows. The Application filter is the main way to narrow it; consider opening on a recently-used or suggested view.

---

## V2 — Applications first (prototype, 2026-12-21)

Turned on with `?v=2` in the request wizard's address (`/iga/enduser/access-requests/<id>?step=items&v=2`); the
new-request page carries it through. V1 is unchanged. Built as options, not copies: `SelectItemsStep
layout="split"` and `EntityCatalogDrawer appPane initialApp`.

**Why:** a request touches a handful of applications, and people think in applications first ("what do I need
in SAP?"). One flat table mixes them; the application filter hides that grouping behind a popover.

### Step 2 — Requested Entitlements

```
┌ SoD Policy Violations banner (unchanged) ──────────────────────────────────────┐
Requested Entitlements (7)
┌ 240px ─────────────────┐  [🔍 Search by name e.g. Sales User]          [+ Add Entitlements]
│ ▦ All Applications   7 │  ┌───────────────────────────────────────────────────────┐
│ ▪ AWS                1 │  │ ☐ Entitlement      Application  Request  Duration  Actions│
│ G Google Workspace ⛨ 2 │  │ ☐ P Payment Rel… [SoD…]ⓘ SAP S/4…  New  Permanent   🗑  │
│ ▪ SAP S/4HANA …    ⛨ 2 │  │   (Application column under All Applications only)      │
│ ○ Zoho CRM           2 │  └───────────────────────────────────────────────────────┘
└────────────────────────┘
```

- Left: DS `NavList` in a bordered panel. All Applications first, then each application in the request with
  its bare logo, item count, and a red shield when one of its items is in an SoD policy violation.
- Right: search with Add Entitlements beside it, then the table for the chosen application. The Application
  column shows under All Applications only. Fixed widths (ADR-0056). Add Entitlements opens the drawer on the
  application chosen here; it can be changed there.
- Removing an application's last item returns the list to All Applications.

### Drawer — three panes (1320px, capped to the viewport)

| Pane | Width | Content |
|---|---|---|
| Applications | 248px | Search over a subtle rule (as ReviewShell's side list), then `NavList` (no chevrons): All Applications and every application with something to request or extend. The count is how many are picked there. Replaces the Application filter. |
| Center | fills | New Entitlements / Extend Current Entitlements tabs, search, table narrowed to the chosen application. Application column under All only. |
| Selected | 280px | Unchanged `SelectionPanel`, grouped New Access / Extensions. |

- Opens on the application chosen behind it in step 2 (`initialApp`).
- Open question: whether the left list should show only applications with requestable access for the active
  tab, or all of them (today: all, with picks counted).
