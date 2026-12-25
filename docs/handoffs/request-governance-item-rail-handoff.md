# Request Governance Item Rail: Dev Handoff

- **Font:** DM Sans
- **Units:** px. Type is written as size / line-height / weight.
- **Scope:** the left rail on the request detail page (`/iga/request-governance/[id]`): heading band, search, and the item list. The flow canvas on the right is out of scope.
- **Source:**
  - Rail: `apps/design-system/src/components/product/request-governance/flow/RequestFlowBoard.tsx`
  - Item row: `apps/design-system/src/components/product/request-governance/flow/RequestItemCard.tsx`
- **Supersedes:** the "Item rail" and "Item card" sections of `request-governance-handoff.md`. The rail is now 352 wide and uses one-line rows instead of cards.

## Rail Shell

| Part | Spec |
|---|---|
| Panel | Width 352 (360 at ≥1280), full height, no fill (sits on the page's `#FFFFFF`) |
| Right rule | 1 solid `#E1E4E8`, full height. This is the only edge between the rail and the flow. |
| Layout | Column: heading band (fixed) on top, list (scrolls) below |
| Page bleed | The board ignores the page's side gutter, so the rail touches the app sidebar edge |

## Heading Band

| Part | Spec |
|---|---|
| Band | Padding 12 24, bottom rule 1 `#E1E4E8`. Height 87 with search, about 42 without. |
| Top row | Heading on the left, tally on the right, gap 12, items centred. 8 below when the search shows. |
| Heading | "Requested Technical Roles (2)": 13 / 18 / 600, `#172B4D`, one line with ellipsis. The count is in brackets inside the heading text. |
| Tally | "1 of 2 pending": 12 / 16 / 400, `#44546F`, gap 6 after the ring, radius 4 (for the focus ring) |
| Progress ring | 16 × 16, stroke 2. Track is the text colour `#44546F` at 25% opacity. Segments: completed `#12855A`, failed `#DC2F2F`, pending `#AF6400`, starting at 12 o'clock and running clockwise. A canceled request uses one grey arc. |
| Tally tooltip | Opens on hover or keyboard focus. Shows one line per state: a 6 × 6 dot in the state colour, the label, then the count on the right (tabular numbers), gap 16. |
| Tally focus | Ring 2 `#FFF4EE` |

### Heading Copy

| Cart contents | Heading |
|---|---|
| All technical roles | Requested Technical Roles (n) |
| All entitlements | Requested Entitlements (n) |
| All applications | Requested Applications (n) |
| Mixed types | Requested Items (n) |

### Tally Copy

| State | Text |
|---|---|
| Open items in one state | "1 of 2 pending" · "1 of 3 failed" |
| Open items in two states | "1 failed · 1 pending" (no total, so it fits beside the heading) |
| All settled | "2 of 2 completed" |
| Request canceled | "1 of 2 canceled" |

## Search

Shown only when the request has 2 or more items. A request with one item has no search, and the band's rule sits directly under the heading.

| Part | Spec |
|---|---|
| Field | DS `Input` size `sm`: full width (304), height 36, radius 8, bg `#FFFFFF`, padding-left 14 |
| Border | 1 `#54637B` (`border.control`). Hover `#172B4D`. Focus 2 `#EB5424`. Disabled `#808B9E`. Error `#C53030`. |
| Search icon | Material `SearchOutlined` 18, `#808B9E`, gap 8 to the text |
| Text | 14 / 20 / 400, `#172B4D` |
| Placeholder | "Search items e.g. IAM Administrator" (uses the first item's name). `#808B9E`, full opacity. |
| Accessible name | "Search Requested Items" |

> **Why `#54637B` and not `#E1E4E8`:** a field's edge is a control boundary, and WCAG 1.4.11 asks for 3:1 against the background. `#E1E4E8` is 1.28:1 and `#C4C9D2` is 1.66:1, so neither may outline a field. `#54637B` is the same token Checkbox, Radio and the attachment text area use. It is set once in the MUI theme, so every Input and Select in the product shares it. Older handoffs that list `#E1E4E8` field borders are out of date on this point.

## Item List

| Part | Spec |
|---|---|
| Scroll area | Padding 16 24, scrolls on its own (thin DS scrollbar `ds-scroll`) |
| List | Column, gap 2. Pulled out by 10 on each side (margin 0 -10), so the row width is 324 and the row's content lines up with the band's 24 gutter. |
| Order | The order the items were requested in. No "Pending" / "Completed" group headings. |
| Empty search result | "Nothing on this request matches "xyz"." 13 / 18 / 400, `#44546F` |

## Item Row

The whole row is one button. There are no links inside it.

| Part | Spec |
|---|---|
| Row | Height 36, padding 8 10, radius 8, gap 10, items centred, border 1 |
| Leading icon | 18 × 18, `#44546F`. Technical role: Material `LaptopOutlined`. Entitlement: `ShieldOutlined`. Application: the vendor logo, 18, plain (no tile, no border). |
| Name | 13 / 18 / 400, `#172B4D`, fills the remaining space, one line with ellipsis, full name in the native title |
| SoD warning (optional) | Material `WarningRounded` 16, `#AF6400`. Shown only when the item has an SoD policy violation. Label: "Includes an SoD policy violation". |
| Status mark | 18 × 18, colour and icon by state (table below). A tooltip gives the state and its timing. |
| Chevron | Material `ChevronRight` 18, `#44546F` |

### Row States

| State | Border | Background |
|---|---|---|
| Rest | 1 transparent | None |
| Hover | 1 transparent | `#F9FAFB` |
| Selected (`aria-current="true"`) | 1 `#EB5424` | None (stays white, also on hover) |
| Keyboard focus | Ring 2 `#FFF4EE`, no browser outline | No change |

Background changes animate with the default colour transition (150 ms).

### Status Mark

| Item state | Icon (Material) | Colour | Tooltip |
|---|---|---|---|
| Waiting on approvers | `PendingOutlined` | `#AF6400` | "Pending · Level 3 · 1d 20h left" |
| Waiting, SLA at risk or breached | `PendingOutlined` | `#AF6400` | "SLA at Risk · Level 2 · 3h left" or "SLA Breached · Level 2 · …" |
| Provisioning | `Sync` | `#1976D2` | "Provisioning · Sep 12, 2026 · 9:30 AM" (approval time) |
| Completed | `CheckCircleOutline` | `#12855A` | "Completed · Sep 14, 2026 · 10:15 AM" |
| Rejected | `CheckCircleOutline` | `#12855A` | "Completed (Rejected) · Sep 13, 2026 · 4:00 PM" |
| Provisioning failed | `ErrorOutline` | `#DC2F2F` | "Provisioning Failed · Sep 13, 2026 · 2:10 PM" (failure time) |
| Canceled | `DoNotDisturbOnOutlined` | `#44546F` | "Canceled · Sep 12, 2026 · 11:00 AM" |

- A rejected item counts as finished, so it takes the green check. The word "Rejected" stays in the tooltip.
- Dates use the product format `Mar 4, 2026 · 10:15 AM` (`lib/datetime`).
- The SLA clock in the pending tooltip comes from the item's SLA rule. It is not computed in the rail.

### Tooltip (status mark)

| Part | Spec |
|---|---|
| Surface | bg `#1E2C38`, text `#FFFFFF`, radius 8, padding 6 10, arrow in the same colour |
| Text | 12 / 1.4 / 500 |

## Colors

| Hex | Name | Used for |
|---|---|---|
| `#EB5424` | Brand Primary | Selected row border, search focus border |
| `#FFF4EE` | Brand Tint | Focus ring on rows and tally |
| `#172B4D` | Text Primary | Heading, item names, search text |
| `#44546F` | Text Secondary / Icon | Tally text, leading icons, chevrons, canceled mark, empty text |
| `#12855A` | Success Fill | Completed and rejected marks, ring completed segment |
| `#AF6400` | Warning Fill | Pending mark, SoD warning, ring pending segment |
| `#DC2F2F` | Danger Fill | Failed mark, ring failed segment |
| `#1976D2` | Info Fill | Provisioning mark |
| `#FFFFFF` | Surface | Rail ground, search field, tooltip text |
| `#F9FAFB` | Surface Hover | Row hover |
| `#E1E4E8` | Border | Rail right rule, band bottom rule |
| `#54637B` | Border Control | Search field border |
| `#808B9E` | Placeholder / Icon Subtle | Search placeholder and icon |
| `#1E2C38` | Sidebar | Tooltip surface |

## Type

| Style | Spec | Example |
|---|---|---|
| body-sm-strong | 13 / 18 / 600 | "Requested Technical Roles (2)" |
| body-sm | 13 / 18 / 400 | Item names, empty search result |
| body | 14 / 20 / 400 | Search text |
| caption | 12 / 16 / 400 | "1 of 2 pending" |
| tooltip | 12 / 1.4 / 500 | Status mark tooltip |

## Behavior

- On arrival, the first item is selected so the flow canvas is never empty.
- Clicking a row selects it and shows its approval flow on the right. The rail stays where it is.
- The search matches the item name, its description, its application and its type. It only filters the rail: the item on the canvas stays there even when the search hides it.
- The heading count and the tally always count every item in the request, not only the ones the search shows.
- Rows never wrap. Long names truncate with an ellipsis, and the marks on the right always stay visible.

## Accessibility

- Each row is a native `<button>`, and the selected one has `aria-current="true"`.
- The status mark has an `aria-label` with the same text as its tooltip, so the state is announced, not only shown by colour.
- The leading icon and the chevron are hidden from screen readers.
- The tally is focusable (tab index 0), so keyboard users can open its breakdown tooltip.
