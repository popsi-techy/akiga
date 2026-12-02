# Request Governance: Styling Dev Handoff

> Measured from the running pages on 2026-12-02 at a 1440 × 900 viewport, or read from the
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
| All Status | 160 | Warning chip "1 pending" / "2 pending"; success "Approved", danger "Rejected" when settled. |
| Submitted | 180 | "Sep 11, 2026 · 8:00 AM", `body-sm` `#44546F` (date and time joined by " · "). |

## 3. Detail page: request flow board

### Header strip

| Part | Spec |
|---|---|
| Strip | Full frame width (bleeds to the edges), bg `#FFFFFF`, padding 12 *gutter* 0, bottom rule 1 `#E1E4E8`, height 70. |
| Icon tile | 40 × 40, radius 8, bg `#FFF4EE`, request icon 20 `#EB5424`. 12 to the title. |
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
| Footer | 16 below, space-between, `caption`: opened time `#44546F` left; SLA clock right (tabular, coloured as on the item card). |

**Approver card**

| Part | Spec |
|---|---|
| Card | Radius 12, border 1 `#E6E8EC`, padding 12, no fill. |
| Row | Avatar 28 round (letter, brand tint), gap 10. Name `body-sm-strong` 13/18/600 `#172B4D`; role `caption` `#44546F`; on behalf of `caption` `#54637B` when someone decided for them. State chip at the right: Approved (success), Rejected (danger), Pending (warning), No Longer Required (neutral). |
| Decided at | 6 below: "Sep 12, 2026 · 9:45 AM" `caption` `#44546F` |
| Justification | 6 below: the approver's words in quotes, `body-sm` 13/18/400 `#44546F`. |
| Files | 10 below when present: outlined file rows; their menus stay clickable above the card's select layer. |

**Tail note** (when the chain stops early): dashed border 1 `#E1E4E8`, radius 16, padding 16 20,
`body-sm` `#44546F`, e.g. "The chain ended here. Nothing after a rejection was asked of anyone."

### Level detail panel (380, right)

Sections divided by a 1 `#E6E8EC` rule, padding 16 0: section title `overline` `#54637B` 10 above its
rows; rows label `caption` `#44546F` left, value `body-sm` `#172B4D` right, 6 apart. The SLA block
has a 6-high pill bar (track `#F9FAFB`, fill in the outcome colour) with "Due Sep 13, 2026 · 8:00 AM"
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

- **"SLA Breached" vs "SLA breached":** the item card and rail chip are Title Case; the level state chip
  (`levelStateLabel`) is sentence case ("SLA breached", "SLA at risk"). Chip labels are names, so they
  should be Title Case everywhere: "SLA Breached", "SLA at Risk".
