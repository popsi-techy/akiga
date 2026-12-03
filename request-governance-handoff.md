# Request Governance: Styling Dev Handoff

> Measured from the running pages on 2026-12-02 (§2.1–§2.4 table spec and §9 inventories added 2026-12-03 from source) at a 1440 × 900 viewport, or read from the
> component source where a value is a state the page was not in. Build with the token, not the
> hex: the hex is what each token resolves to today.

- **Routes:** list `/iga/request-governance` · detail `/iga/request-governance/[id]` (e.g. `rg-2405`)
- **Source:** `app/iga/request-governance/page.tsx`, `components/product/request-governance/flow/`
  (`RequestFlowBoard`, `RequestItemCard`, `ApprovalFlowCanvas`, `ApproverCard`, `LevelDetailPanel`,
  `flowVocabulary`), DS `DataTable`, `StatusChip`, `TimelineItem`, `IdentityCell`, `PeekSlot`
- **Font:** DM Sans. Type is size / line-height / weight. **Units:** px.

## 1. Tokens

| Token | Hex | Used for |
|---|---|---|
| `brand.primary` | `#EB5424` | Active tab, selected item card and level card border, header icon |
| `brand.subtle` | `#FFF4EE` | Header icon tile, person avatars |
| `text.primary` | `#172B4D` | Titles, names, values |
| `text.secondary` | `#44546F` | Descriptions, table headers, roles, timestamps, quotes |
| `text.tertiary` | `#54637B` | Overlines ("LEVEL 2", "BUSINESS JUSTIFICATION") |
| `text.link` | `#1565C0` | Links |
| `surface.default` | `#FFFFFF` | Cards, table body, rail |
| `background.subtle` | `#F9FAFB` | Canvas area behind the level cards, table header |
| `border.default` | `#E1E4E8` | Card, table, input borders, header rules |
| `border.subtle` | `#E6E8EC` | Approver card border, empty progress segment |
| `border.strong` | `#C4C9D2` | Card hover border, neutral chip border |
| `icon.subtle` | `#808B9E` | ⓘ person tips |
| `status.success.fill` / `.subtle` / `.border` / `.fg` | `#12855A` / `#F0FFF4` / `#68D391` / `#00695C` | Done: bar, Approved chip, ✓ marker |
| `status.warning.solid` | `#FACC15` | Current level: progress bar |
| `status.warning.fill` | `#AF6400` | Live (deciding now) level card border; SLA at risk bar |
| `status.warning.subtle` / `.border` / `.fg` | `#FFFBEC` / `#FFE794` / `#856404` | Pending chips, role tile in the rail |
| `status.danger.fill` | `#DC2F2F` | Breached / failed progress bar |
| `status.danger.subtle` / `.border` / `.fg` | `#FEF5F5` / `#FEB2B2` / `#C53030` | SLA Breached, Critical, Rejected chips, ⌛ breached marker, overdue text |
| `status.info.subtle` / `.border` / `.fg` | `#F5FAFE` / `#90CAF9` / `#0D47A1` | "Technical Role" header chip, Low risk chip, submission marker |
| `status.neutral` chip | bg `#F8F8FA`, border `#C4C9D2`, text `#44546F` | Type chips in the table, "Self" |

| Type style | Spec | | Radius | Value |
|---|---|---|---|---|
| `h2` | 24 / 32 / 700 | | `md` | 8 |
| `h4` | 18 / 26 / 600 | | `lg` | 12 |
| `h5` | 16 / 24 / 600 | | `xl` | 16 |
| `body` / `body-medium` | 14 / 20 / 400 · 500 | | `pill` | 9999 |
| `body-sm` / `-strong` | 13 / 18 / 400 · 600 | | | |
| `caption` / `-medium` | 12 / 16 / 400 · 500 | | | |
| `overline` | 12 / 16 / 600, uppercase, tracking 0.72 | | | |

**Status chip** (all chips): pill, padding 2 8, gap 6, `caption-medium`, 1 border. Lifecycle states
carry a 6 dot (Pending, Approved, SLA Breached); classifications (types, risk) have none.

## 2. List page: Request Governance

| Part | Spec |
|---|---|
| Frame | Page padding 24 / page gutter (32 at normal widths; content caps at 1600 centred, ADR-0039) |
| Title | "Request Governance", `h2` 24/32/700 `#172B4D` |
| Description | `body` `#44546F`, 4 below: "Monitor access requests across applications, entitlements, and technical roles. Open a request to review each resource and intervene when a line is stuck." |
| Tabs | 20 below. "Pending (3)" · "Completed (3)". Active `#EB5424` with a 2 underline in brand; inactive `#44546F`. Count in brackets in the label. |
| Toolbar | 16 below the tabs. Search 384 × 36, radius 8, border `#E1E4E8`, search icon 18, placeholder "Search by ID, person or app e.g. Salesforce". Then the DS **Filter** button (secondary, 36 high, orange count pill when filters are on). |
| Table card | 12 below. Radius 12, border 1 `#E1E4E8`, bg `#FFFFFF`, clips. Fills the page height; the body scrolls, the pager stays. |
| Header row | Height 46, bg `#F9FAFB`, padding 10 16, `body-sm` 13/24/400 `#44546F` |
| Body row | Height 49, padding 10 16, `body-sm` `#172B4D`, bottom rule 1 `#E1E4E8`. Rows are not clickable; the first column is the link (underlined on row hover, ADR-0037). |
| Pager | Bottom: rows-per-page select (10) left, "1–3 of 3" + chevrons right. |

### Columns (layout fixed)

| Column | Width | Cell |
|---|---|---|
| Request ID | 140 | "RG-2405", `body-sm-strong` `#172B4D`, tabular numbers. Opens the request. |
| Type | 160 | Neutral chip: Application · Entitlement · Technical Role (Type column rule, ADR-0040) |
| Requested By | 200 | Round avatar 28 (letter, `#FFF4EE` / `#EB5424`, ring) + name `body-sm-strong`, then ⓘ 14 `#808B9E` that opens the person hover card. No email line. |
| Requested For | 200 | Same as Requested By, or a neutral **Self** chip when the requester asked for themselves. |
| Resources | 240 | First resource: mark (app logo 20, or the role tile) + name `body-sm-strong`, then "+1" `#44546F` for the rest. |
| All Status | 160 | Warning chip "1 pending" / "2 pending" while any item is open; success chip "Completed" once every item is done. No dot. |
| Submitted | 180 | "Sep 11, 2026 · 8:00 AM", `body-sm` `#44546F` (date and time joined by " · "). |

### 2.1 Table anatomy (DS `DataTable`, `layout="fixed"`, `fillHeight`)

| Part | Spec |
|---|---|
| Frame | Radius 12, border 1 `#E1E4E8`, bg `#FFFFFF`, `overflow: hidden`. Fills the space under the toolbar; the body scrolls inside it, the header and pager stay. |
| Minimum width | Every column has a pixel width, so the table's minimum is their sum: 140 + 160 + 200 + 200 + 240 + 160 + 180 = **1280**. Narrower than that, the table scrolls sideways (edge fades 12 wide appear on the scrolling side); it never squeezes the columns. |
| Header cell | Padding 10 16 (MUI small), bg `#F9FAFB`, bottom 1 `#E1E4E8`. Text `body-sm` 13 / 400 `#44546F`, one line, ellipsis. Headers are Title Case and never blank. |
| Sort control | Every column is sortable. Label + MUI sort arrow 18 to its right: hidden at rest, `#54637B` at 50% on header hover, full `#172B4D` on the active column (up = ascending, down = descending). Clicking the active column flips the order. `aria-sort` on each header. |
| Body cell | Padding 10 16, `body-sm` 13 `#172B4D`, bottom 1 `#E1E4E8`. Columns marked `wrap` (Requested By, Requested For, Resources, All Status, Submitted) may wrap; the rest are one line with ellipsis and the full value in a native tooltip. |
| Row height | 49 at rest (a 28 avatar row sets it). Rows are not links. |
| Row hover | Whole row `#F9FAFB` (`surface.hover`). The first column's main text underlines (ADR-0037). Cursor is a pointer only over the first column. |
| First column link | `role="link"`, Tab-focusable, Enter opens. Focus: 2 outline `#FFF4EE`, offset 2, radius 6. A button inside the cell keeps its own click. |
| Pager | Footer, top rule 1 `#E1E4E8`, padding 10 16, space-between. Left: rows-per-page select 34 high, min 72 wide, radius 8, border `#E1E4E8` (hover `#C4C9D2`), 13 text, options 10 · 25 · 50 (default 10). Right: "1–3 of 3" `body-sm` `#44546F`, 12 gap, then previous / next icon buttons (`ChevronLeft` / `ChevronRight` 20 `#44546F`, 2 apart, disabled at the ends at 38% opacity). |

### 2.2 Table states

| State | Spec |
|---|---|
| Loading | First 240 ms after the page opens. Five skeleton rows, same height and padding as body rows: each cell a text-bar skeleton (MUI `Skeleton` text, default grey with a pulse) across the column. Header and pager stay. |
| Empty (tab has no rows) | One row filling the table height. Centred column, padding 48 0, gap 4: title `body-strong` 14 / 600 `#172B4D`, message `body-sm` `#44546F`, max width 384. Pending tab: "No Pending Requests" / "Requests that still have work land here. Clear search or filters if you expected to see some." Completed tab: "No Completed Requests" / "Requests where every resource is done land here." |
| No match (search or filter) | The same empty row and copy. The Filter button keeps its orange count pill so the cause is visible. |
| Filtered | Filter button shows the count pill (orange, white number). The table shows only matching rows; the tab counts do not change (they count the queue, not the view). |

### 2.3 Cells: avatars, marks and text

| Column | Element | Spec |
|---|---|---|
| Request ID | Text | "RG-2405", `body-sm-strong` 13 / 18 / 600 `#172B4D`, tabular numbers. Underlines on row hover. |
| Type | Chip | Neutral, no dot: pill, padding 2 8, 22 high, `caption-medium` 12 / 16 / 500. bg `#F8F8FA`, border 1 `#C4C9D2`, text `#44546F`. "Application" · "Entitlement" · "Technical Role". |
| Requested By | Avatar | 28 round, one letter (first of the name, upper case), font 14 / 600 `#EB5424` on `#FFF4EE`. Ring 1 `#FFF4EE` with a 2 white gap (the ring sits outside the 28 box). |
| | Name | 10 right of the avatar. `body-sm-strong` 13 / 18 / 600 `#172B4D`, one line, ellipsis. |
| | Person tip | 4 right of the name: `InfoOutlined` 14 `#808B9E`, `#172B4D` on hover. Hover or focus opens the person card (DS `IdentityTip`: avatar, name, email, job title, department, status; an open link `#1565C0` with `OpenInNewOutlined` 16 only when the person is in the directory). |
| | Email | Not shown in the table (the tip has it). |
| Requested For | Same as Requested By | Or, when the requester asked for themselves, a neutral "Self" chip (same spec as Type). |
| Resources | Mark | First resource only: app logo 28 (radius 6) for an application or entitlement, or the type tile 28 (radius 8, `ShieldOutlined` 18 `#0D47A1` on `#F5FAFE` for an entitlement, `LaptopOutlined` 18 `#856404` on `#FFFBEC` for a technical role). |
| | Name | 10 right of the mark, `body-sm-strong` `#172B4D`, ellipsis, full name as tooltip. |
| | "+N" | 6 right of the first resource, plain text (not a chip): `caption-medium` 12 / 500 `#44546F`, help cursor, focusable. Hover or focus opens a card tooltip (white, radius 12, shadow, padding 12, max 420 wide) listing the other resources in the same mark + name style, wrapped 6 apart. "None" `#54637B` when a request has no resources. |
| All Status | Chip | No dot. Warning "1 pending" (bg `#FFFBEC`, border `#FFE794`, text `#856404`), success "Completed" (bg `#F0FFF4`, border `#68D391`, text `#00695C`). |
| Submitted | Text | "Sep 11, 2026 · 8:00 AM", `body-sm` 13 / 400 `#44546F`, no wrap. Date and time joined by " · " (always `lib/datetime`). |

### 2.4 Page text and controls

| Element | Text style | Colour |
|---|---|---|
| Page title "Request Governance" | `h2` 24 / 32 / 700, tracking tight | `#172B4D` |
| Page description | `body` 14 / 20 / 400, 4 below | `#44546F` |
| Tab label "Pending (3)" | `body` 14 / 400 (weight never changes on selection) | Rest `#44546F`, hover `#172B4D`, selected `#EB5424`, indicator 2 `#EB5424`, tab row rule 1 `#E1E4E8`. Hover adds a `#F9FAFB` wash behind the label. |
| Search input | 36 high, radius 8, border `#E1E4E8` (hover and focus states from DS `Input`), text `body-sm` `#172B4D`, placeholder `#54637B` "Search by ID, person or app e.g. Salesforce", `SearchOutlined` 18 | |
| Filter button | DS `FilterButton`: secondary, 36 high, `TuneOutlined` 18 + "Filter", count pill when filters are on | `#172B4D`, pill `#EB5424` / white |
| Filter drawer | Right drawer 820 wide. Title "Filter", subtitle "Narrow the operations queue." Groups: Resource Type, Stage, Origin. Footer: "N available" / "N of M match" left, "Reset All" + "Apply Filter" right. Staged: nothing changes until Apply. | |

Spacing down the page: title → description 4 · description → tabs 20 · tabs → toolbar 16 · toolbar → table 12 · search ↔ Filter 12.

## 3. Detail page: request flow board

### Header strip

| Part | Spec |
|---|---|
| Strip | Full frame width (bleeds to the edges), bg `#FFFFFF`, padding 12 *gutter* 0, bottom rule 1 `#E1E4E8`, height 70. |
| Icon tile | Request of several items: 40 × 40, radius 8, bg `#FFF4EE`, `FactCheckOutlined` 22 `#EB5424`. Request of one item: that item's mark at `md` (app logo 40, or the type tile 36). 12 to the title. |
| Title | "RG-2405" `h4` 18/26/600 `#172B4D`, then the warning chip "1 pending" (gap 10). |
| Sub line | `body-sm` `#44546F`: "Requested by **Priya Shah** · Requested for **Ananya Patel** · Submitted **Sep 11, 2026 · 8:00 AM**" (names and date in `#172B4D` 500). |

### Body layout

Two columns, full height under the header, no page scroll; each region scrolls on its own.

| Region | Spec |
|---|---|
| Item rail (left) | Width 380 (400 at ≥1280), right rule 1 `#E1E4E8`, bg `#FFFFFF`. |
| Flow (right) | Flexible, min 420. Header band 64 + the canvas. |
| Level panel | Opens at the far right when a level is selected: 380 wide, flush (`PeekSlot`). Closes on its × or by selecting the level again. |

### Item rail

| Part | Spec |
|---|---|
| Header band | Height 64, padding 0 24. Left: "Requested technical roles" `body-sm-strong` `#172B4D` (names the item type in the request). Right: a small ring + "1 of 2 pending" `caption` `#44546F`. Under it, 6 below, the request's worst SLA chip ("SLA Breached"). |
| Search | Padding 0 24 16, bottom rule 1 `#E1E4E8`. Input 36, placeholder "Search items e.g. Salesforce". |
| List | Padding 20 24, cards 12 apart, scrolls. |

### Item card (one per requested resource)

| Part | Spec |
|---|---|
| Card | Button, full width, padding 16, radius 16, bg `#FFFFFF`, border 1 `#E1E4E8`; hover `#C4C9D2`; **selected `#EB5424`** (no shadow: the border is the whole selected signal). Focus ring 2 `#FFF4EE`. |
| Row 1 | Mark 28 (app logo in an outlined tile, or the role tile: radius 8, bg `#FFFBEC`, icon `#856404`), gap 10, name `body-medium` 14/20/500 `#172B4D` (one line, ellipsis), optional subtitle `caption` `#44546F`. Risk chip at the right ("Critical (88)" danger, "Low (24)" info). Centred on one line; top-aligned when there is a subtitle. |
| Progress bar | 16 below. Height 4, two pill segments 2 apart: the completed stages in the outcome colour (`#DC2F2F` breached, `#12855A` done, `#FACC15` current, `#AF6400` at risk), the remaining stages `#E6E8EC`. Widths proportional to stages; the colour stops at a stage boundary, never mid-stage. |
| Row 3 | 12 below, space-between. Left: outcome chip ("SLA Breached", "Approved", "Pending"). Right: SLA clock `caption` tabular: overdue `#C53030` ("1841h 37m overdue"), on time `#12855A` ("Completed on Time"), otherwise `#44546F`. |

### Flow header band

Height 64, padding 0 32, gap 10, bottom rule 1 `#E1E4E8`. Item mark 20 + name `h5` 16/24/600 `#172B4D`
(for an entitlement: "Application › Entitlement", the app in `#44546F`), then the type chip (info, e.g.
"Technical Role") and the risk chip.

### Approval timeline (canvas)

| Part | Spec |
|---|---|
| Canvas | bg `#F9FAFB`, padding 24 32, scrolls. A vertical timeline (`<ol>`), one row per step, 16 between rows. |
| Marker | 36 round, border 1, 4 ring in the canvas colour `#F9FAFB` (so the line passes behind it), icon 18. Submitted: info (`#F5FAFE` / `#90CAF9` / `#0D47A1`, `PostAddOutlined`). Approved: success (`#F0FFF4` / `#68D391` / `#00695C`, ✓). Breached: danger (`#FEF5F5` / `#FEB2B2` / `#C53030`, ⌛). Not reached: bg `#FFFFFF`, border `#E1E4E8`, icon `#54637B`. |
| Connector | 1 wide, dashed: 6 on, 2 off, `#E1E4E8`, centred under the markers, from marker to marker. |
| Card column | Cards sit 16 right of the markers. |

**Request Submitted card**

| Part | Spec |
|---|---|
| Card | Radius 16, border 1 `#E1E4E8`, bg `#FFFFFF`, padding 20. |
| Overline | "REQUEST SUBMITTED" `overline` `#54637B` |
| Requester | 16 below: avatar 28 + name `body-sm-strong` `#172B4D`, role `caption` `#44546F`, time `caption` `#44546F` 4 below, "Requested for **Ananya Patel** — Data Scientist" `caption` (name `#172B4D`). |
| Justification | 16 below: overline "BUSINESS JUSTIFICATION", then the text 6 below, `body-sm` `#44546F`, in quotes. |
| Attachments | 16 below when present: outlined file rows (DS `FileAttachmentField`, outlined). |

**Level card**

| Part | Spec |
|---|---|
| Card | Radius 16, padding 20, bg `#FFFFFF`, border 1: rest `#E1E4E8` (hover `#C4C9D2`); **live level (deciding now) `#AF6400`**; **selected `#EB5424`** (selection wins). The whole card selects the level (a transparent button layer under the content). |
| Row 1 | "LEVEL 2" `overline` `#54637B` left; level state chip right (Approved · Pending · SLA at risk · SLA breached · Rejected · Skipped). |
| Title | 6 below: "Security Board" `h5` 16/24/600 `#172B4D` |
| Approver line | 2 below, `caption` `#44546F`: "Majority of 3 — 2 needed", then " · 1 recorded" in `#54637B`. Single approver levels: "Single approver". |
| Approvers | 16 below, cards 10 apart (see Approver card). |
| Footer | Only on a live level or a level with several approvers. 16 below, space-between, `caption`: "Opened …" / "Closed …" `#44546F` left; SLA clock right on a live level (tabular, coloured as on the item card). |

**Approver card**

| Part | Spec |
|---|---|
| Card | Radius 12, border 1 `#E6E8EC`, padding 12, no fill. |
| Row | Avatar 28 round (letter, brand tint), gap 10. Name `body-sm-strong` 13/18/600 `#172B4D`; job title (or the level name) `caption` `#44546F`; email `caption` `#54637B` in the level panel only. State chip at the right: Approved (success), Rejected (danger), Pending (warning), No Longer Required (neutral). |
| Decided at | 6 below: "Sep 12, 2026 · 9:45 AM" `caption` `#44546F` |
| Justification | 6 below: the approver's words in quotes, `body-sm` 13/18/400 `#44546F`. |
| Files | 10 below when present: outlined file rows; their menus stay clickable above the card's select layer. |

**Approval Policy Applied card** (the step between Submitted and Level 1, when a policy matched)

| Part | Spec |
|---|---|
| Card | Same as Request Submitted: radius 16, border 1 `#E1E4E8`, bg `#FFFFFF`, padding 20. |
| Overline | "APPROVAL POLICY APPLIED" `overline` `#54637B` |
| Policy box | 12 below: radius 12, border 1 `#E6E8EC`, padding 12, gap 12. Policy name `body-sm-strong` `#172B4D`; description `caption` `#44546F` 2 below; "Matched Sep 11, 2026 · 8:01 AM" `caption` `#44546F` 4 below. Right: tertiary icon button xs with `InfoOutlined` 16, tooltip "Policy Details". |
| Why It Matched | 16 below: overline "WHY IT MATCHED", text 6 below `body-sm` `#44546F`. |

**Tail note** (when the chain stops early): dashed border 1 `#E1E4E8`, radius 16, padding 16 20,
`body-sm` `#44546F`, e.g. "The chain ended here. Nothing after a rejection was asked of anyone."

### Level detail panel (380, right)

Sections divided by a 1 `#E6E8EC` rule, padding 16 0: section title `overline` `#54637B` 10 above its
rows; rows label `caption` `#44546F` left, value `body-sm` `#172B4D` right, 6 apart. The SLA block
(live levels only) has the DS `Meter`: 4 high, two pill segments 2 apart, used part in the level's
colour, the rest `#E6E8EC`, with "Due Sep 13, 2026 · 8:00 AM"
`caption` `#44546F` and the clock right.

## 4. States: one vocabulary (`flowVocabulary.tsx`)

| Tone | Word | Chip | Bar / connector colour | Level border |
|---|---|---|---|---|
| done | Approved | success | `#12855A` | `#E1E4E8` |
| current | Pending | warning | `#FACC15` | `#AF6400` (live) |
| risk | SLA at risk | warning | `#AF6400` | `#AF6400` (live) |
| breached | SLA breached | danger | `#DC2F2F` | `#AF6400` (live) |
| failed | Rejected | danger | `#DC2F2F` | `#E1E4E8` |
| pending (not reached) | — | neutral | `#C4C9D2` | `#E1E4E8` |
| skipped | Skipped / No Longer Required | neutral | `#C4C9D2` | `#E1E4E8` |

"Pending" is the only word for "nobody has answered yet": the header count, the rail and the levels
all use it. Every colour comes with its word (chip or label), so state never rests on colour alone.
`current` is yellow, not blue, because blue is the product's link colour.

## 5. Interactions

| Element | Behaviour |
|---|---|
| Request ID (list) | Opens the detail page. Row hover underlines the ID; the row itself is not a link. |
| ⓘ beside a person | Hover card: avatar, name, email, job title, department, status. No "open" link when the person is not in the directory. |
| Item card | Selects the resource; the flow header and timeline switch to it. Selected border `#EB5424`. |
| Level card | Click toggles the level panel at the right; selected border `#EB5424`. |
| Search (rail) | Filters the item cards by name; "No items match…" `body-sm` `#44546F` when empty. |
| Focus | Every control: 2 ring `#FFF4EE`. |

## 6. Responsive

| Width | Changes |
|---|---|
| ≥ 1664 | Content caps at 1600, centred (list). The detail board is a full-bleed workspace. |
| 1280 – 1664 | Rail 400; flow flexible; level panel 380 when open. |
| < 1280 | Rail 380. The flow keeps a 420 minimum and scrolls sideways before squeezing the cards. |

## 7. Accessibility

- Item cards and level cards expose `aria-current="true"` when selected; level cards are labelled "Level 2 — Security Board".
- Status is always a word (chip or label); the bars and markers are `aria-hidden`.
- Tabs, search and the filter are keyboard reachable in reading order; the timeline is an ordered list.

## 8. Known inconsistency (to fix)

- **"1 pending" chip:** the All Status chip and the detail header chip are sentence case; chip
  labels are names, so "1 Pending" would follow the casing rule.
- **"SLA Breached" vs "SLA breached":** the item card and rail chip are Title Case; the level state chip
  (`levelStateLabel`) is sentence case ("SLA breached", "SLA at risk"). Chip labels are names, so they
  should be Title Case everywhere: "SLA Breached", "SLA at Risk".

## 9. Inventories

### 9.1 Icons

All icons are MUI **Outlined** (Material Symbols outline set), except the SoD warning, which is
`WarningRounded` so it stays solid at 15. Size is the `fontSize` in px; colour is inherited from
the container unless stated.

| Where | Icon | Size | Colour | Container |
|---|---|---|---|---|
| List search, rail search | `SearchOutlined` | 18 | `#54637B` (input adornment) | Input start adornment |
| List Filter button | `TuneOutlined` | 18 | `#172B4D` | DS `FilterButton` (secondary, 36) |
| Person tip, beside a name | `InfoOutlined` | 14 | `#808B9E`, `#172B4D` on hover | None; opens the hover card |
| Person hover card, open link | `OpenInNewOutlined` | 16 | `#1565C0` | Text link |
| Detail header, request of several items | `FactCheckOutlined` | 22 | `#EB5424` | 40 tile, radius 8, `#FFF4EE` |
| Resource type tile: entitlement | `ShieldOutlined` | 18 | `#0D47A1` | Type tile on `#F5FAFE` (see 9.2) |
| Resource type tile: technical role | `LaptopOutlined` | 18 | `#856404` | Type tile on `#FFFBEC` |
| Item card, SoD conflict after the name | `WarningRounded` | 15 | `#AF6400` | None; `sr-only` "SoD Conflict", tooltip = SoD summary |
| Timeline: Request Submitted | `PostAddOutlined` | 18 | `#0D47A1` | 36 marker, info |
| Timeline: Approval Policy Applied | `PolicyOutlined` | 18 | `#54637B` | 36 marker, neutral |
| Timeline: level approved | `CheckOutlined` | 18 | `#00695C` | 36 marker, success |
| Timeline: level rejected | `CloseOutlined` | 18 | `#C53030` | 36 marker, danger |
| Timeline: level pending / at risk | `HourglassEmptyOutlined` | 18 | `#856404` | 36 marker, warning |
| Timeline: level breached | `HourglassEmptyOutlined` | 18 | `#C53030` | 36 marker, danger |
| Timeline: tail note | `HourglassEmptyOutlined` | 18 | `#54637B` | 36 marker, neutral |
| Policy card, details | `InfoOutlined` | 16 | `#44546F` | Tertiary icon button xs, 24 |
| Level panel close | `CloseOutlined` | 18 | `#44546F` | 26 hit area (padding 4), radius 8, hover `surface.hover` |
| Attachments (DS `FileAttachmentField`) | `PictureAsPdfOutlined` · `TableChartOutlined` · `ImageOutlined` · `DescriptionOutlined`, row menu `MoreVert` | 18 | Type colour / `#44546F` | Outlined file row |

Rules: one icon per meaning (the hourglass always means "waiting on a person", the paper-with-plus
always "filed"). Never a paper plane for submission. Markers carry the icon; the chip beside the
card carries the word.

### 9.2 Avatars and marks

| Mark | Size | Shape | Fill / content | Ring | Used in |
|---|---|---|---|---|---|
| Person avatar `s` | 28 | Round | One letter (first of the name), `#EB5424` on `#FFF4EE`, font 14 / 600 | 1 `#FFF4EE` with a 2 white gap | List Requested By / For, Request Submitted card, Approver card |
| Person avatar `xs` | 24 | Round | Letter 12 / 600, same tint | 1 `#FFF4EE` with a 1 white gap | Compact identity cells |
| App logo, rail | 28 | Radius 8 | Vendor logo 17 inside, white | Border 1 `#E6E8EC` (`AppIcon` outlined) | Item card, application and entitlement items |
| App logo, flow header | 22 | Radius 8 | Logo 16, no tile (`AppIcon` surface) | None | Flow header band |
| App logo, list | 28 | Radius 6 | Logo (`EntityAvatar` application) | None | Resources column |
| Type tile `sm` | 28 | Radius 8 | Glyph 18: entitlement `#0D47A1` on `#F5FAFE`; technical role `#856404` on `#FFFBEC` | None | Item card, flow header, Resources column |
| Type tile `md` | 36 | Radius 8 | Same glyphs | None | Detail header, one-item request |
| Request tile | 40 | Radius 8 | `FactCheckOutlined` 22 `#EB5424` on `#FFF4EE` | None | Detail header, several items |
| Progress ring | 16 | Circle, stroke 2 | Track `#44546F` (current colour), arc `#12855A`; whole ring green when every item is done | None | Rail header count |

Rules: a person is round, a thing is square (ADR avatar rule). One letter, never two. The person
ring is the brand tint, never grey (grey reads as inactive). One silhouette down the rail: every
item mark is 28 whatever the resource.

### 9.3 Lines and dividers

| Line | Spec | Where |
|---|---|---|
| Header strip rule | 1 solid `#E1E4E8`, full bleed | Under the detail header |
| Column divider | 1 solid `#E1E4E8`, full height | Right edge of the item rail |
| Rail band rule | 1 solid `#E1E4E8` under the search (or under the title band when there is no search) | Item rail |
| Flow header rule | 1 solid `#E1E4E8` | Under the 64 flow header band; level with the rail's rule |
| Panel edge | 1 solid `#E1E4E8` on the left only (docked) | Level panel |
| Panel header rule | 1 solid `#E1E4E8` | Under the level panel header (padding 16 20) |
| Panel section rule | 1 solid `#E6E8EC`, none above the first section | Between level panel blocks |
| Timeline connector | 1 wide, dashed 6 on / 2 off, `#E1E4E8`, centred on the 36 markers | Approval timeline |
| Marker halo | 4 ring in the canvas colour `#F9FAFB` | Lets the connector pass behind each marker |
| Item progress bar | 4 high, pill ends, 2 gap between the done and to-go segments | Item card |
| SLA meter | 4 high, same build as the progress bar | Level panel |
| Table row rule | 1 solid `#E1E4E8` | List table rows |
| Tab underline | 2 `#EB5424` under the active tab; 1 `#E1E4E8` under the tab row | List tabs |
| Tail note border | 1 dashed `#E1E4E8` | Tail note card |

No rule above a stack of bordered cards (the cards are the separators), and never two separators
for one boundary.

### 9.4 Cards

| Card | Radius | Border (rest / hover / selected) | Padding | Fill | Shadow | Click |
|---|---|---|---|---|---|---|
| List table | 12 | `#E1E4E8` | Rows 10 16 | `#FFFFFF`, header `#F9FAFB` | None | First column only |
| Item card | 16 | `#E1E4E8` / `#C4C9D2` / `#EB5424` | 16 | `#FFFFFF` | None | Whole card (button) |
| Request Submitted | 16 | `#E1E4E8` | 20 | `#FFFFFF` | None | No |
| Approval Policy Applied | 16 | `#E1E4E8` | 20 | `#FFFFFF` | None | Info button only |
| Policy box (inside) | 12 | `#E6E8EC` | 12 | None | None | No |
| Level card | 16 | `#E1E4E8` / `#C4C9D2` / `#EB5424`; live `#AF6400` | 20 | `#FFFFFF` | None | Whole card (overlay button) |
| Approver card | 12 | `#E6E8EC` | 12 | None | None | No; file menus stay clickable |
| Tail note | 16 | 1 dashed `#E1E4E8` | 16 20 | None | None | No |
| Level panel | 0 (docked) | Left 1 `#E1E4E8` | Header 16 20, body 4 20 | `#FFFFFF` | None | Close |
| File row (outlined) | 8 | `#E1E4E8` | DS `FileAttachmentField` | `#FFFFFF` | None | Row menu |

Rules: selection is the brand border alone (no lift, no tint). Live wins over rest; selection wins
over live. Cards on the canvas are white on `#F9FAFB`; inner cards (approver, policy box) are
borderless-fill with the subtle border, one step quieter than their parent.

### 9.5 Text styles in use

| Style | Size / line / weight | Where (colour) |
|---|---|---|
| `h2` | 24 / 32 / 700 | List page title (`#172B4D`) |
| `h4` | 18 / 26 / 600 | Detail header request ID (`#172B4D`) |
| `h5` | 16 / 24 / 600 | Flow header item name; level card title; level panel title (`#172B4D`) |
| `body` | 14 / 20 / 400 | Page description (`#44546F`); tab labels |
| `body-medium` | 14 / 20 / 500 | Item card name (`#172B4D`) |
| `body-strong` | 14 / 20 / 600 | Table empty-state title (`#172B4D`) |
| `body-sm` | 13 / 18 / 400 | Table cells, Submitted date, quoted justifications, tail note, panel row values (`#44546F` / `#172B4D`) |
| `body-sm-strong` | 13 / 18 / 600 | Request ID, person and resource names in the table, rail heading, requester and approver names, policy name (`#172B4D`) |
| `caption` | 12 / 16 / 400 | Job titles, timestamps, approver line, SLA clocks (tabular), rail count, panel row labels (`#44546F`; clocks take the status colour) |
| `caption-medium` | 12 / 16 / 500 | Every chip; "+N" overflow (`#44546F`) |
| `overline` | 12 / 16 / 600, upper case, tracking 0.72 | "LEVEL 2", "REQUEST SUBMITTED", "BUSINESS JUSTIFICATION", "APPROVAL POLICY APPLIED", "WHY IT MATCHED", panel section titles (`#54637B`) |

Rules: a text style is the whole type spec (no extra weight or size classes); emphasis is the
`-strong` step. Numbers that tick (IDs, clocks, counts) use tabular figures. Names truncate with an
ellipsis and keep the full text as a tooltip; sentences wrap.
