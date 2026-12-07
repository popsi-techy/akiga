# Workflow Versions: Dev Handoff

> Measured from the running page on 2026-12-07 at a 1920 × 1080 viewport, or read from the
> component source where a value is a state the page was not in. Build with the token, not the
> hex: the hex is what each token resolves to today.

- **Route:** `/iga/automation/workflows/[id]`, tab **Workflow Versions** (e.g. `wf-birthright-joiner`)
- **Source:** `components/product/automation/WorkflowVersionsView.tsx`, `WorkflowFlowPreview.tsx`,
  `app/iga/automation/workflows/[id]/page.tsx`, data `data/workflow-versions.ts`. DS `Accordion`
  (ADR-0043), `FlowCanvas` (`onExpand`, `expandLabel`), `StatusChip`, `IconTile`, `Button`, `Menu`,
  `Modal`, `Dialog`, `Drawer`, `Input`.
- **Font:** DM Sans. Type is size / line-height / weight. **Units:** px.

## 1. Tokens

| Token | Hex | Used for |
|---|---|---|
| `brand.primary` | `#EB5424` | Primary buttons, selected tab, version icon |
| `brand.subtle` | `#FFF4EE` | Version icon tile, workflow avatar, focus ring |
| `text.primary` | `#172B4D` | Titles, values, version names |
| `text.secondary` | `#44546F` | Descriptions, row labels ("Created On"), tertiary button text |
| `text.tertiary` | `#54637B` | Labels in the active version's date line |
| `text.inverse` | `#FFFFFF` | Text on primary and danger buttons |
| `surface.default` | `#FFFFFF` | Cards, version rows, modal, toolbar |
| `surface.hover` | `#F9FAFB` | Accordion header hover, menu item hover |
| `background.subtle` | `#F9FAFB` | Flow canvas, accordion list well, accordion icon tile |
| `border.default` | `#E1E4E8` | Card, accordion, toolbar, button and modal rules |
| `border.subtle` | `#E6E8EC` | Canvas frame, version row cards |
| `border.strong` | `#C4C9D2` | Neutral chip border, secondary button hover |
| `icon.default` | `#44546F` | Chevron, toolbar icons, close (×) |
| `icon.subtle` | `#808B9E` | Round separators in the date line |
| `status.success` fg / subtle / border / dot | `#00695C` / `#F0FFF4` / `#68D391` / `#00695C` | "Active" chip |
| `status.warning` fg / subtle / border / dot | `#856404` / `#FFFBEC` / `#FFE794` / `#FACC15` | "Draft" chip, "2 Drafts" summary pill |
| `status.neutral` fg / subtle / border / dot | `#44546F` / `#F8F8FA` / `#C4C9D2` / `#C4C9D2` | "Inactive", "Deactivated", "2 Inactive" |
| `status.info` fg / subtle / border | `#0D47A1` / `#F5FAFE` / `#90CAF9` | Event chip in the page header ("Joiner") |
| `status.danger.fg` / `.solid` | `#C53030` / `#C53030` | Delete menu item, modal Delete, Delete confirm button |
| `flow.terminal` | `#CFE5FC` | Start and End pills on the canvas |

| Type style | Spec | Example |
|---|---|---|
| `h4` | 18 / 26 / 600 | "Version 3", page title |
| `h5`-modal | 16 / 20 / 600 | Modal title "Version 5" |
| `body-sm` | 13 / 18 / 400 | Date line, page description |
| `body-sm-medium` | 13 / 18 / 500 | Version name in a row, Expand Preview |
| `body-sm-strong` | 13 / 18 / 600 | "Other Versions (4)" |
| `button` (small) | 13 / 20 / 500 | Every button on this tab |
| `caption` | 12 / 16 / 400 | Accordion description, row dates, modal subtitle |
| `caption-medium` | 12 / 16 / 500 | Chips |

| Radius | Value | Used for |
|---|---|---|
| `sm` | 6 | Icon tiles |
| `md` | 8 | Buttons, canvas frame, version rows, menu |
| `lg` | 12 | Active version card, accordion, canvas toolbar, Expand Preview |
| `xl` | 16 | Modal, dialogs |
| `pill` | 9999 | Chips |

**Status chip** (every chip here): pill, 22 high, padding 2 8, gap 6, `caption-medium`, border 1.
Lifecycle states (Active, Draft, Inactive, Deactivated) lead with a 6 dot drawn as an SVG circle.
The event chip is a classification, so it has no dot and no icon.

## 2. Page Context

The tab sits under the workflow's page header. Only the parts that changed with this work are listed.

| Part | Spec |
|---|---|
| Header avatar | 40 × 40, radius 6, `#FFF4EE`, letter 20 / 600 `#EB5424` |
| Title | Workflow name, `h4` `#172B4D`. Chips 12 to its right, 12 apart: status chip, then the **event chip** (info, no dot or icon: the event label, or "No Trigger" when there is none). |
| Description | `body-sm` `#44546F`, under the title |
| Header actions | Right: "Deactivate" (or "Activate") secondary, "Edit Basic Details" secondary with `EditOutlined`, then the ⋮ menu. Buttons 36 high, 8 apart. |
| Tabs | "Workflow Versions" · "Execution History (6)". 32 high, `body` 14 / 400, padding 0 8. Selected `#EB5424` with a 2 brand underline, rest `#44546F`. |
| Tab body | 20 below the tab row. The two sections below sit 16 apart, 20 padding at the bottom. |

### Edit Basic Details drawer

Opens from the header button. DS `Drawer`.

| Part | Spec |
|---|---|
| Header | Icon `AccountTreeOutlined` 22 `#EB5424` in the brand tile. Title "Edit Basic Details". Subtitle "Update the name and description. To change the steps, edit a version." |
| Fields | "Workflow Name" (required, DS `Input`) and "Description" (multiline `Input`) |
| Footer | "Cancel" secondary · "Save" primary. Save is disabled while the name is blank. |
| On save | Saves the name and description only (the steps belong to a version), closes, toast "Workflow details saved." |

## 3. Active Version Card

One card holding the version that runs: a header row with its facts and actions, then its flow full width underneath.

| Part | Spec |
|---|---|
| Card | Full content width (caps at 1600 with the page), radius 12, border 1 `#E1E4E8`, bg `#FFFFFF`, padding 12, clips. Column, 12 between header and canvas. |
| Header row | Inset 4 inside the card's padding, so its content sits 16 from the card edge. Height 46. Icon, text block and actions centred on one line, 12 apart. |
| Icon tile | DS `IconTile` brand `lg`: 40 × 40, radius 6, bg `#FFF4EE`, `AccountTreeOutlined` `#EB5424` |
| Title line | "Version 3" `h4` 18 / 26 / 600 `#172B4D`, then the status chip 8 right |
| Date line | 2 below the title, `body-sm` 13 / 18 / 400, one line, wraps on narrow screens (4 row gap). Three facts, each **label** `#54637B` + 4 + **value** `#172B4D`: "Activated On Oct 7, 2026 · 12:32 PM" · "Created On …" · "Last Updated …". Facts are split by a 4 round dot `#808B9E`, 10 each side. A version never activated reads "Activated On Never". |
| Actions | Right end. See the state table below. Buttons 36 high, radius 8, padding 0 16, 8 apart. |
| Canvas frame | Full width, height `max(362, 100vh − 358)` (722 at 1080 high), radius 8, border 1 `#E6E8EC`, clips |

### Header states

| State | Chip | Actions |
|---|---|---|
| Live (workflow Active, this version Active) | Success "Active" | **Edit** primary (`#EB5424`, white, `EditOutlined` 18) |
| Workflow deactivated (version still marked Active) | Neutral "Deactivated" | **Edit** secondary + **Activate** primary |
| No version Active (draft workflow: the newest version is shown) | That version's chip, e.g. warning "Draft" | **Edit** secondary + **Activate** primary |
| No versions at all | None | The header is replaced by "This workflow has no versions yet." `body-sm` `#44546F`, centred, padding 24 |

Secondary button: bg `#FFFFFF`, border 1 `#E1E4E8`, text `#172B4D`; hover bg `#F9FAFB`, border `#C4C9D2`.
Primary: `#EB5424`, white text; hover `#C9441E`, pressed `#9E3416`.

### Flow canvas

DS `FlowCanvas` in read-only mode, the same cards the builder draws.

| Part | Spec |
|---|---|
| Canvas | bg `#F9FAFB` with the dot grid, scrolls both ways. The flow is centred, 40 above and below, drawn at 100%. |
| Terminals | "Start" and "End" pills, bg `#CFE5FC`, `body-sm-strong` |
| Step cards | 320 wide, radius 16, border 1 `#E1E4E8`, bg `#FFFFFF`, padding 12 16, gap 12. Tile 32 (radius 8) + title `body-medium` + one-line summary `caption` `#44546F`. Read-only: no hover lift, no insert points. |
| Toolbar | Bottom-left, 16 from the bottom and left. Two floating pieces, 8 apart, both 42 high. |
| Zoom pill | Radius 12, border 1 `#E1E4E8`, bg `#FFFFFF`, padding 6 8, gap 4, shadow `0 4px 8px -2px rgba(23,43,77,.08), 0 2px 4px -2px rgba(23,43,77,.04)`. Zoom Out · "100%" (`caption` tabular `#44546F`, 44 wide) · Zoom In · Fit to View. Icon buttons 28, icon 18 `#44546F`, hover `#F9FAFB`. |
| Expand Preview | Same surface, border, radius and shadow as the pill. Padding 0 12, gap 6. `OpenInFullOutlined` 16 `#44546F` + "Expand Preview" `body-sm-medium` `#172B4D`. Hover `#F9FAFB`, focus ring 2 `#FFF4EE`. Opens the preview modal (section 5) for this version. |

## 4. Other Versions (Accordion)

Every version except the one on top, newest first, folded away. DS `Accordion`, closed by default. Shown only when there is at least one other version.

### Header (always visible)

| Part | Spec |
|---|---|
| Frame | Radius 12, border 1 `#E1E4E8`, bg `#FFFFFF`, clips. Closed height 62. |
| Header button | The whole row is the toggle. Padding 12 16, gap 12. Hover bg `#F9FAFB`. Focus: inset ring 2 `#FFF4EE`. `aria-expanded` and `aria-controls` set. |
| Icon tile | `IconTile` neutral `sm`: 28 × 28, radius 6, bg `#F9FAFB`, `HistoryOutlined` `#44546F` |
| Title | "Other Versions (4)", `body-sm-strong` 13 / 18 / 600 `#172B4D`, count tabular |
| Description | 2 below, `caption` `#44546F`, one line with ellipsis. With a live version: "Drafts and versions that ran before. Activating one replaces Version 3." Otherwise: "Drafts and versions that ran before." |
| Summary pills | Right, 6 apart: warning "2 Drafts" (singular "1 Draft"), neutral "2 Inactive". A pill with a zero count is not shown. |
| Chevron | `ExpandMore` 20 `#44546F`, rotates 180° when open (200 ms) |

### Body (open)

| Part | Spec |
|---|---|
| Body | Top rule 1 `#E1E4E8`, no padding |
| List well | bg `#F9FAFB`, padding 12, rows 8 apart |
| Version row | Card: radius 8, border 1 `#E6E8EC`, bg `#FFFFFF`, padding 12 16, height 62. One line, centred, 16 between groups. |
| Name group | Flexible. "Version 5" `body-sm-medium` 13 / 18 / 500 `#172B4D`, chip 8 right ("Draft" warning, "Inactive" neutral) |
| Dates | Right-aligned before the actions, `caption` 12 / 16, the two facts 24 apart. Each: label `#44546F` + 4 + value `#172B4D`. "Created On Dec 2, 2026 · 12:32 PM" · "Last Updated Dec 2, 2026 · 12:32 PM". Hidden below the `md` breakpoint (768). |
| Actions | 4 apart. **Preview** tertiary (`VisibilityOutlined` 18, text `#44546F`, no border, hover `#F9FAFB`). **Activate** secondary. **⋮** icon button 28, `aria-label` "More actions for Version 5". |
| ⋮ menu | DS `Menu`: radius 8, border 1 `#E1E4E8`, shadow `0 12px 16px -4px rgba(23,43,77,.08), 0 4px 6px -2px rgba(23,43,77,.04)`, 190 wide. Items 34 high, padding 7 16, `body-sm` 13 / 400, icon 18, hover `#F9FAFB`. Drafts: **Edit** (`EditOutlined`, `#172B4D`), a 1 divider, then **Delete** (`DeleteOutline`, `#C53030`). Inactive versions: **Delete** only. |

On open, the section scrolls itself into view (smooth, nearest edge) so the rows are not left below the fold.

## 5. Version Preview Modal

Opened by **Preview** on a row or **Expand Preview** on the canvas. DS `Modal`, centred.

| Part | Spec |
|---|---|
| Backdrop | Black at 50% |
| Panel | 1040 wide, 85vh high, radius 16, bg `#FFFFFF`, shadow `0 20px 24px -4px rgba(23,43,77,.10), 0 8px 8px -4px rgba(23,43,77,.04)` |
| Header | Padding 16 20, bottom rule 1 `#E1E4E8`, height 72. Brand tile 36 (radius 6, `AccountTreeOutlined` 22 `#EB5424`), 12 to the text. Title "Version 5" 16 / 20 / 600 `#172B4D` with the status chip 8 right. Subtitle 2 below: "Last Updated Dec 2, 2026 · 12:32 PM" `caption` `#44546F`. Close (×) at the right: 32, icon `#44546F`, radius 8. |
| Body | No padding. The read-only flow canvas fills it, same spec as section 3, without Expand Preview. |
| Footer | Padding 12 20, top rule 1 `#E1E4E8`, buttons 8 apart, right-aligned except Delete. |

### Footer buttons

| Version shown | Left | Right |
|---|---|---|
| The live version | None | **Close** secondary · **Edit** primary |
| Any other version | **Delete** tertiary, `DeleteOutline`, text `#C53030`, pushed to the far left | **Close** secondary · **Edit** secondary · **Activate Version 5** primary |

The live version has no Delete: the version that runs cannot be removed.

## 6. Confirmations

DS `Dialog`: 440 wide, radius 16, same shadow as the modal. Title 18 / 24 / 600 `#172B4D`. Body `body` `#44546F`, version names in `#172B4D` bold. Buttons 36 high, right-aligned, 8 apart.

| Dialog | Title | Body | Buttons |
|---|---|---|---|
| Activate (a version is live) | "Activate Version 5?" | "New lifecycle events will run **Version 5** instead of **Version 3**, which becomes inactive. Runs already in progress finish on Version 3." | "Cancel" secondary · "Activate" primary |
| Activate (nothing live) | "Activate Version 3?" | "New lifecycle events will run **Version 3**." | Same |
| Delete | "Delete Version 2?" | "**Version 2** will be removed from this workflow's history. The active version is not affected. This cannot be undone." | "Keep" secondary · "Delete" danger (bg `#C53030`, white) |

## 7. Behavior

- **Which version is on top:** the Active version. If none is Active (a draft workflow), the newest version, so the tab still shows a flow.
- **Statuses:** at most one version is Active. Drafts were saved but never activated. Inactive versions ran before and were replaced. A version still marked Active while the workflow is deactivated shows as "Deactivated".
- **Activate** (row, card or modal): opens the Activate confirmation. On confirm, that version becomes Active with Activated On and Last Updated set to now, the previous Active version becomes Inactive, the workflow takes its flow and turns Active, the modal closes, and the toast "Version 5 is now active." appears.
- **Delete** (row menu or modal): opens the Delete confirmation. On confirm the version is removed, the modal closes, toast "Version 2 deleted." The Active version can never be deleted.
- **Edit** (card, modal or a draft's menu): opens the workflow builder.
- **Preview / Expand Preview:** opens the modal for that version. Nothing changes until an action is confirmed.
- **Dates** always come from `lib/datetime` `formatDateTime`: "Oct 7, 2026 · 12:32 PM".
- **Data:** read and written through `data/workflow-versions.ts` (`listWorkflowVersions`, `activateWorkflowVersion`, `deleteWorkflowVersion`), never `localStorage` directly. Versions are listed newest first by number.

## 8. Accessibility

- The card is a `section` labelled "Active Version". The dates are a `dl` (label `dt`, value `dd`). The round separators are `aria-hidden`.
- The accordion header is a `button` inside an `h3`, with `aria-expanded` and `aria-controls`. The body is a `region` named "Other Versions".
- Every icon-only control has a label: "More actions for Version N", "Zoom In", "Zoom Out", "Fit to View", "Close".
- Focus rings use `brand.subtle` at 2. Every action is reachable by Tab. Esc closes the modal, the menu and the dialogs.
- Status is never colour alone: each chip carries its word ("Draft", "Inactive", "Active").
