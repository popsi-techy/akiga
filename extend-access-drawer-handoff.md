# Extend Access Drawer: Dev Handoff

- **Font:** DM Sans
- **Units:** px. Type is written as size / line-height / weight.
- **Source:** `apps/design-system/src/components/product/enduser/ExtendAccessDrawer.tsx`

## Trigger

- "Extend Access" text link in the Actions column: 13 / 18 / 500, `#1565C0`, underline on hover, right-aligned.

## Drawer Shell and Header

| Part | Spec |
|---|---|
| Panel | Opens from the right, width 1200 (max 100vw), full height, bg `#FFFFFF` |
| Header | Padding 16 24, gap 16, bottom border 1 `#E1E4E8` |
| Icon tile | 44 × 44, radius 6, bg `#FFF4EE`, icon 22 `#EB5424` (Material `UpdateOutlined`) |
| Title | "Extend Access" 18 / 1.25 / 600, `#172B4D` |
| Subtitle | 14 / 1.25 / 400, `#44546F`, 2 above |
| Close (×) | Icon 20 `#44546F`, padding 6, radius 8, hover bg `#F9FAFB` |
| Body | Two columns, no outer padding: table area fills the width, dock is 320 |

## Table Area (left)

| Part | Spec |
|---|---|
| Area padding | 20 24 |
| Search input | 280 × 36, radius 8, border 1 `#E1E4E8` (hover `#C4C9D2`, focus `#EB5424`), icon 18 `#808B9E`, text 13 `#172B4D`, placeholder `#808B9E`, 12 below |
| Table frame | Border 1 `#E1E4E8`, radius 12, bg `#FFFFFF` |
| Header row | bg `#F9FAFB`, 13 / 400 `#44546F`, bottom border 1 `#E1E4E8` |
| Body row | bg `#FFFFFF`, hover `#F9FAFB`, bottom border 1 `#E1E4E8`, text 13 `#172B4D`, one line with ellipsis |
| Columns | Checkbox 48 · Name flexible · Application 132 (entitlements only) · Current Tenure 132 · New Tenure 208 · Actions 80, right-aligned |
| Name cell | Square letter avatar 24 (radius 6, bg `#FFF4EE`, letter `#EB5424`), gap 10, name 13 / 18 / 600 `#172B4D`, ⓘ hover card for entitlements |
| Current Tenure | Date 13 `#44546F` + " · 19d left" `#54637B`. "Permanent" in `#44546F`. Past dates read "expired". |
| Remove | 32 × 32, radius 8, trash icon 18 `#44546F`. Hover: bg `#F9FAFB`, icon `#C53030`. Tooltip "Remove from List". |
| Selection strip | Shows as the first body row while rows are ticked. Holds the bulk "Set tenure" control, 220 wide. |

## New Tenure Control

| State | Spec |
|---|---|
| Field | Height 36, padding 0 12, radius 8, bg `#FFFFFF`, gap 8 |
| Border | Default `#E1E4E8` · hover `#C4C9D2` · open `#EB5424` · focus ring 2 `#FFF4EE` |
| Content | Leading icon 15 `#44546F` (clock = Permanent, calendar = date), text 13 `#172B4D`, chevron 16 `#44546F`. A date reads "Jan 31, 2027, 11:59 PM". |
| Menu (Permanent / Custom) | 4 below the field, at least as wide as it, radius 8, border 1 `#E1E4E8`, shadow `0 4px 8px -2px rgba(23,43,77,.08), 0 2px 4px -2px rgba(23,43,77,.04)` |
| Menu item | Padding 8 12, gap 10, icon 18 `#44546F`, text 13 `#172B4D`, hover `#F9FAFB`, selected check 16 `#EB5424` |
| Custom date popover | Width 280, padding 12, 12 between rows. Labels "Set Date" / "Set Time" 12 / 16 / 600 `#44546F`. Date and time fields 36 high. Cancel and Save at the bottom right. |

## Justification Dock (right)

| Part | Spec |
|---|---|
| Panel | Width 320, bg `#F9FAFB`, left border 1 `#E1E4E8` |
| Header | Padding 16, gap 8, icon 18 `#44546F`, "Justification" 16 / 24 / 600 `#172B4D`, required "*" `#C53030` |
| Content | Padding 0 16, gap 8 |
| Template select | Height 36, radius 8, border `#E1E4E8`, bg `#FFFFFF`, placeholder "Select justification" `#808B9E` |
| Text area | At least 5 rows, radius 8, border `#E1E4E8`, bg `#FFFFFF`, text 13 `#172B4D` |

## Footer

- Padding 16 24, top border 1 `#E1E4E8`, buttons right-aligned, gap 8.
- Buttons: height 36, radius 8, padding 0 16, 14 / 500.

| Button | Default | Hover | Other |
|---|---|---|---|
| Cancel | bg `#FFFFFF`, border `#E1E4E8`, text `#172B4D` | bg `#F9FAFB`, border `#C4C9D2` | None |
| Submit Request | bg `#EB5424`, text `#FFFFFF` | `#C9441E` | Pressed `#9E3416`. Disabled fill `#C4C9D2`, with a tooltip giving the reason. |

## Colors

| Hex | Name | Used for |
|---|---|---|
| `#EB5424` | Brand Primary | Submit, icon tile icon, focus border |
| `#C9441E` | Brand Hover | Submit hover |
| `#9E3416` | Brand Pressed | Submit pressed |
| `#FFF4EE` | Brand Tint | Icon tile, avatar, focus ring |
| `#172B4D` | Text Primary | Titles, names, values |
| `#44546F` | Text Secondary / Icon | Subtitle, table headers, icons |
| `#54637B` | Text Tertiary | "Days left", checkbox border |
| `#808B9E` | Placeholder | Placeholders, search icon |
| `#1565C0` | Link | Extend Access trigger |
| `#C53030` | Danger | Required mark, remove hover |
| `#FFFFFF` | Surface | Panel, rows, fields |
| `#F9FAFB` | Subtle | Dock, table header, hover |
| `#E1E4E8` | Border | Dividers, field borders |
| `#C4C9D2` | Border Strong | Hover border, disabled fill |

## Type

| Style | Spec | Example |
|---|---|---|
| h4 | 18 / 26 / 600 | Drawer title |
| h5 | 16 / 24 / 600 | "Justification" |
| body | 14 / 20 / 400 | Subtitle |
| button | 14 / 20 / 500 | Cancel, Submit Request |
| body-sm-strong | 13 / 18 / 600 | Item name |
| body-sm | 13 / 18 / 400 | Table values, fields |
| caption-strong | 12 / 16 / 600 | "Set Date", "Set Time" |

## Behavior

- Every row starts as **Permanent** each time the drawer opens.
- A custom date cannot be earlier than today or the item's current expiry, so an extension never shortens access. The time defaults to **11:59 PM**.
- A bulk custom date for the selected rows cannot be earlier than the latest minimum date among them.
- Removing a row drops it from the request only. With every row removed, the table shows "Nothing to Extend".
- Submit stays disabled until every row has a tenure and the justification has at least 10 characters. The tooltip says what is missing.
- Picking a justification template fills the text area. "Other" leaves it empty.
- On submit: the toast "Extension requested for 2 items. Your approver will review it." appears, then the drawer closes.
