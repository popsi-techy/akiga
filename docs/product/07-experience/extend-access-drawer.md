# Extend access drawer

Specification for the right-hand drawer used to extend access, and the same drawer opened as **Resubmit request**. Colors and spacing below are the design-system tokens the screen consumes, resolved to the light palette.

| | |
|---|---|
| Component | `apps/design-system/src/components/product/enduser/ExtendAccessDrawer.tsx` |
| Shell | `Drawer` in `apps/design-system/src/design-system/components/Drawer/Drawer.tsx` |
| Tokens | `apps/design-system/src/design-system/tokens/tokens.ts` and `palette.ts` |
| Opened from | End-user request summary (Extend access, Resubmit request) and My Assets (Extend access) |
| Width | **1200px**, capped at `100vw` |
| Anchor | Right. Modal drawer, MUI elevation 16 |

Submit is a stub. It shows a success toast and closes. It does not write a new request yet.

---

## 1. What it does

One step. The reader sets a new tenure for each selected item and writes a justification, then submits.

- Every item opens as **Permanent**.
- **Custom** picks a date and a time. The date cannot be earlier than today, and cannot be earlier than the item’s current expiry, so extend never shortens access.
- A custom day with no chosen time lapses at **23:59**.
- The reader can search the selection, remove a row, and set tenure for the ticked rows at once.
- Justification is required. At least **10 characters**. A suggested reason fills the field. **Other** does not.
- The primary button stays unavailable until every row has a tenure and the justification is long enough. The reason is on the button’s tooltip.

### Where the columns come from

| Item | Name column | Application column |
|---|---|---|
| Entitlement | Entitlement | Yes. Parent application, 132px |
| Application | Application | No. The item is the application |
| Role | Role | No |

An entitlement row can show an info tip (risk and catalog detail) beside the name. Roles and applications do not.

### Resubmit

Same shell. Copy changes:

| | Extend | Resubmit |
|---|---|---|
| Title | Extend access | Resubmit request |
| Subtitle | Set a new tenure for the selected access. | Set the tenure, add a justification, and resubmit for approval. |
| Primary | Submit request | Resubmit request |
| Toast | Extension requested for N item(s). Your approver will review it. | Request resubmitted for N item(s). Your approver will review it. |

A note sits above the table when there is something to say:

| Case | Tone | Title | Body |
|---|---|---|---|
| Rejected | Warning | Rejected | The reviewer’s justification for that item. Several notes are joined |
| Failed to provision | Warning | Provisioning failed due to a workflow error | It is advised to contact your administrator to resolve the workflow before resubmitting. |

A mixed selection shows both notes. Extend access shows neither.

---

## 2. Layout

```
┌────────────────────────────────────────────── drawer 1200px ─┐
│ [44 icon]  Title                          [close]            │  header, pad 24
│            Subtitle                                          │
├──────────────────────────────────────────────────────────────┤
│  table pane (flex, pad 24×20)     │  justification 320px     │
│  optional note                    │  bg #F9FAFB              │
│  search 280×36                    │  pad 16                  │
│  table, sticky header             │  select + textarea       │
│                                   │                          │
├──────────────────────────────────────────────────────────────┤
│                              [Cancel]  [Submit request]      │  footer, pad 24×16
└──────────────────────────────────────────────────────────────┘
```

The body has no extra drawer padding (`disablePadding`). The table pane and the dock each pad themselves, so the dock’s left rule meets the header rule and the footer rule.

| Region | Size | Padding | Gap |
|---|---|---|---|
| Sheet | 1200px wide, full height | — | — |
| Header | Icon tile 44×44 | 24px all sides | 16px between tile, titles, and close |
| Title block | — | Subtitle 2px under the title | — |
| Close | Hit target includes 6px padding, icon 20px | — | Pulled 4px toward the right edge |
| Table pane | Remaining width | 24px horizontal, 20px vertical | — |
| Note | Full pane width | See banner below | 16px under the note |
| Search | 280px wide, 36px tall | — | 12px under the field |
| Table card | Fills the pane | — | Radius 12px, 1px border |
| Selection column | 48px | — | — |
| Justification dock | 320px (`w-80`) | Header 16px. Fields 16px horizontal, 8px between fields | 8px between icon and heading |
| Footer | — | 24px horizontal, 16px vertical | 8px between buttons |

Table header band is **46px** (DataTable, `size="small"`). A live cell measured 45px including the way the browser reports the box.

---

## 3. Color

Token name, then the hex it resolves to.

### Surfaces and lines

| Use | Token | Hex |
|---|---|---|
| Sheet, cards, inputs, menus | `surface.default` | `#FFFFFF` |
| Page / header band / dock fill | `background.subtle` | `#F9FAFB` |
| Hover on close, menu row, remove | `surface.hover` | `#F9FAFB` |
| Disabled button fill | `surface.disabled` | `#C4C9D2` |
| Hairline on header, footer, dock, table rows | `border.default` | `#E1E4E8` |
| Tenure control border at rest | `border.default` | `#E1E4E8` |
| Tenure control border on hover | `border.strong` | `#C4C9D2` |
| Tenure control border while open | `brand.primary` | `#EB5424` |
| Focus ring on tenure and remove | `brand.subtle` | `#FFF4EE` |

### Text and icons

| Use | Token | Hex |
|---|---|---|
| Title, row name, field value | `text.primary` | `#172B4D` |
| Subtitle, table header, secondary value, picker label | `text.secondary` | `#44546F` |
| “· 12d left”, placeholder | `text.tertiary` / `text.disabled` | `#54637B` / `#808B9E` |
| Required asterisk, remove icon on hover | `status.danger.fg` | `#C53030` |
| Icons (search, calendar, description, close) | `icon.default` | `#44546F` |
| Search icon | `icon.subtle` | `#808B9E` |
| Check on the selected tenure | `icon.brand` | `#EB5424` |

### Brand marks

| Use | Token | Hex |
|---|---|---|
| Header icon tile fill | `brand.subtle` | `#FFF4EE` |
| Header icon | `icon.brand` | `#EB5424` |
| Primary button fill | `brand.primary` | `#EB5424` |
| Primary button hover | `brand.primaryHover` | `#C9441E` |
| Primary button label | `brand.onPrimary` | `#FFFFFF` |
| Secondary button fill | `surface.default` | `#FFFFFF` |
| Secondary button label | `text.primary` | `#172B4D` |
| Secondary button border | `border.default` | `#E1E4E8` |
| Secondary button hover fill | `surface.hover` | `#F9FAFB` |
| Secondary button hover border | `border.strong` | `#C4C9D2` |

### Warning note (resubmit)

| Use | Token | Hex |
|---|---|---|
| Fill | `status.warning.subtle` | `#FFFBEC` |
| Border | `status.warning.border` | `#FFE794` |
| Icon and text | `status.warning.fg` | `#856404` |

### Elevation

Popovers (tenure menu, date and time picker) use `elevation.md`:

`0 4px 8px -2px rgba(23, 43, 77, 0.08), 0 2px 4px -2px rgba(23, 43, 77, 0.04)`

The shadow color is ink `#172B4D` at low alpha.

---

## 4. Type

Font is **DM Sans**. Base size is 14px.

| Role | Style | Size / line | Weight |
|---|---|---|---|
| Drawer title | h4 | 18 / 26 | 600 |
| Subtitle | body | 14 / 20 | 400 |
| Dock heading “Justification” | h5 | 16 / 24 | 600 |
| Table header | body-sm | 13 / 18 | 400 |
| Row name | body-sm strong | 13 / 18 | 600 |
| Tenure, application, menu item | body-sm | 13 / 18 | 400 |
| “Set date” / “Set time” | caption strong | 12 / 16 | 600 |
| Avatar initial (size s) | — | 14px in a 28px tile | 600 |

Avatar tile radius is 6px (`radius.avatar`). Header icon tile is the same radius at 44×44, icon 22px.

---

## 5. Radius, controls, icons

| Element | Radius | Height |
|---|---|---|
| Inputs, select, tenure trigger, buttons | 8px (`radius.md`) | 36px (`controlHeight.sm`) |
| Table card | 12px (`radius.lg`) | Fills the pane |
| Warning note | 12px | — |
| Popover | 8px | — |
| Close and remove | 8px | Remove is 32×32. Close icon is 20px |

| Icon | Size |
|---|---|
| Header mark | 22px |
| Search, description, menu option, remove | 18px |
| Tenure trigger glyph | 15px |
| Chevron and selected check | 16px |
| Close | 20px |

Tenure trigger padding is 12px horizontal. Menu rows are 12px horizontal and 8px vertical, with 10px between icon and label. The date/time popover is **280px** wide, padded 12px, with 12px between the date block, the time block, and the actions. Field labels sit 6px above their control.

---

## 6. Table

Fixed layout, sticky header, internal scroll, multi-select. Selected rows are not tinted (`highlightSelectedRows` is off). The selection strip is the table’s own docked bar.

| Column | Width | Content |
|---|---|---|
| Select | 48px | Checkbox. Header selects the page |
| Name | Flexible, wraps the cell content | 28px avatar, name, optional entitlement tip |
| Application | 132px | Entitlements only. Otherwise omitted |
| Current tenure | 132px | `Permanent`, or `12 Aug 2026 · 12d left`. The countdown is tertiary |
| New tenure | Control width | Permanent / Custom trigger, full width of the cell |
| Actions | 80px, right | Remove. Tooltip “Remove from list” |

Current tenure is plain text, not a chip. A future date reads `{date} · {n}d left`. Today is `0d left`. A past date is `expired`.

Empty table:

| | Title | Message |
|---|---|---|
| Search misses | No access matches | Try a different search term. |
| Every row removed | Nothing to extend | Every item was removed from the list. |

Search placeholder: `Search selected access e.g. Salesforce`.

With rows ticked, the strip shows a 220px **Set tenure** control. It applies one plan to the ticked rows. A bulk custom date cannot be earlier than the strictest selected row.

---

## 7. Tenure picker

The trigger is a full-width button: icon, label, chevron.

| State | Border | Label |
|---|---|---|
| Permanent | `#E1E4E8` | Permanent |
| Custom, saved | `#E1E4E8` | `12 Aug 2026, 11:59 PM` |
| Menu or picker open | `#EB5424` | Current label |
| Bulk | `#E1E4E8` | Set tenure |

The menu drops 4px below the trigger, at least as wide as the trigger, white, 1px `#E1E4E8`, radius 8px.

- **Permanent** commits immediately and closes.
- **Custom** closes the menu and opens the date/time popover. Draft date starts at the saved date, or at the earliest allowed day. Draft time starts at the saved time, or 23:59.
- The chosen option shows a 16px check, except on the bulk trigger, which has no single value.
- **Save** commits the date and time. It stays unavailable until a date is set. **Cancel** discards the draft.

---

## 8. Justification dock

320px column, fill `#F9FAFB`, 1px `#E1E4E8` on the left.

Heading is **Justification** with a red asterisk. There is no second “Justification” label under it.

| Control | Notes |
|---|---|
| Select | Placeholder `Select justification`. Height 36px. Menu matches the field width. A long option ellipsizes; hover shows the full sentence |
| Textarea | Placeholder `Describe why you need it longer e.g. Q4 audit fieldwork runs to December`. Minimum 5 rows. Required |

Suggested reasons, in order:

1. I require access to this application for my daily job responsibilities.
2. Required for participation in a newly assigned cross-functional project.
3. My previous access was revoked due to inactivity, but I need it again.
4. Other

Choosing 1–3 replaces the textarea with that sentence. Choosing Other leaves whatever is already written.

---

## 9. Footer

Right aligned. 8px between buttons. Both are `sm` (36px).

| Button | Variant | When |
|---|---|---|
| Cancel | Secondary | Always. Closes without saving |
| Submit request / Resubmit request | Primary | Unavailable, with a tooltip, until tenure and justification are valid |

Unavailable reasons, in the order the reader would fix them:

1. Set a new tenure for every item.
2. Add a justification of at least 10 characters.

---

## 10. Spacing scale used on this screen

The scale is 4px. These are the steps this drawer actually uses.

| Token | px | Where |
|---|---|---|
| 0.5 | 2 | Subtitle under the title |
| 1 | 4 | Popover offset under the tenure trigger. Space above the picker actions |
| 1.5 | 6 | Close padding. Label-to-field in the picker |
| 2 | 8 | Footer button gap. Dock field stack. Menu row vertical padding. Picker action gap |
| 2.5 | 10 | Menu row icon gap. Warning note icon gap |
| 3 | 12 | Search under-margin. Tenure horizontal padding. Picker padding and stack. Warning note vertical padding |
| 4 | 16 | Header inner gap. Dock padding. Footer vertical padding. Warning note horizontal padding. Note under-margin |
| 5 | 20 | Table pane vertical padding |
| 6 | 24 | Header padding. Table pane horizontal padding. Footer horizontal padding |
| 8 | 32 | Remove button |
| 11 | 44 | Header icon tile (`h-11`) |
