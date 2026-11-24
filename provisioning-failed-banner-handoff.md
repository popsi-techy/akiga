# Provisioning Failed Banner: Dev Handoff

The danger note at the top of a request summary when some items failed to provision. Example: "2 of 3 roles failed to provision".

- **Font:** DM Sans
- **Units:** px. Type is written as size / line-height / weight.
- **Component:** DS `InfoBanner`, `tone="danger"`, inline layout, with a trailing action button
- **Source:** `apps/design-system/src/components/product/access-requests/RequestSummaryView.tsx`

## Container

| Property | Value |
|---|---|
| Element | `<aside role="note">`, `aria-label` = the title text |
| Layout | Flex row, items centered, gap 10 |
| Width | Fills its column (no max width) |
| Padding | 12 16 |
| Background | `#FEF5F5` |
| Border | 1 solid `#FEB2B2` |
| Radius | 12 |
| Shadow | None |

## Icon

| Property | Value |
|---|---|
| Glyph | Material `ErrorOutlineOutlined` |
| Size | 18 |
| Color | `#C53030` |
| Behavior | Does not shrink; `aria-hidden` |

## Text

One paragraph: a bold lead-in, then the sentence.

| Part | Spec |
|---|---|
| Paragraph | 13 / 1.375 (snug) / 400, `#C53030`, clamps to 2 lines |
| Title (lead-in) | Same size, weight 600, followed by ": " — "2 of 3 roles failed to provision:" |
| Description | Weight 400 — "Resubmit the failed roles to try again." |
| Block | Takes the remaining width (`flex: 1; min-width: 0`) |

The title counts the failed items over the total, and the noun matches the request type: roles, entitlements or applications.

## Action Button

DS `Button`, `variant="secondary"`, `size="sm"`.

| Property | Value |
|---|---|
| Height | 36 |
| Padding | 0 16 |
| Radius | 8 |
| Font | 14 / 20 / 500 |
| Text | `#172B4D` |
| Background | `#FFFFFF` |
| Border | 1 solid `#E1E4E8` |
| Hover | bg `#F9FAFB`, border `#C4C9D2` |
| Leading icon | Material `ReplayOutlined`, 18, gap 8 |
| Placement | Right end of the row, vertically centered, does not shrink |
| Label | "Resubmit failed roles" (the noun follows the request type) |

**On click:** opens the Resubmit drawer, preloaded with only the failed items.

## Colors

| Hex | Token | Used for |
|---|---|---|
| `#FEF5F5` | `status.danger.subtle` | Banner background |
| `#FEB2B2` | `status.danger.border` | Banner border |
| `#C53030` | `status.danger.fg` | Icon and all banner text |
| `#FFFFFF` | `surface.default` | Button background |
| `#E1E4E8` | `border.default` | Button border |
| `#C4C9D2` | `border.strong` | Button hover border |
| `#F9FAFB` | `surface.hover` | Button hover background |
| `#172B4D` | `text.primary` | Button label and icon |

## Notes

- **Contrast:** `#C53030` on `#FEF5F5` is about 5.4:1, which passes WCAG AA for 13px text.
- **Copy casing:** the product rule is Title Case for button labels. Per that rule the label should read "Resubmit Failed Roles". The prototype currently shows sentence case.
- **When it shows:** only when at least one item in the request failed to provision. It sits above the Request Overview card, 16 above it.
