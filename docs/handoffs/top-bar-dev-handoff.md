# Top Bar: Developer Handoff

Final specs, measured in the browser on 2026-12-17. Decision record: [PDR-0014](../product/12-decisions/0014-console-switcher.md).

Source: `ProductTopbar.tsx`, `ConsoleSwitcher.tsx` and `NotificationsPanel.tsx` in `apps/design-system/src/components/product/`.
Use the tokens; the hex values are for reference in the light theme.

## 1. Bar

| Property | Value | Token |
|---|---|---|
| Height | 56px, sticky at the top | `layout.topbarHeight` |
| Background | `#FFFFFF` | `background.canvas` |
| Bottom line | 1px `#E1E4E8` | `border.default` |
| Side padding | Same gutter as the page: 32px, growing on screens where the 1600px content is centered | `ds-gutter-x` |
| Space between breadcrumb and right group | At least 24px | `gap-6` |
| Vertical alignment | Everything centered on one line | |

The breadcrumb icon lines up with the page title's left edge. The avatar lines up with the right edge of the page content.

**Shadow:** none at the top of the page. Once the page scrolls, `elevation.md` at 75% opacity, faded in. Equal to
`0 4px 8px -2px rgba(23,43,77,.06), 0 2px 4px -2px rgba(23,43,77,.03)`.

## 2. Breadcrumb

| Part | Size | Color |
|---|---|---|
| Section icon (same as the sidebar's) | 18px | `#44546F` `icon.default` |
| Earlier levels | 14px / 20px, weight 500 | `#44546F` `text.secondary` |
| Current page (last level) | 14px / 20px, weight 500 | `#172B4D` `text.primary` |
| Chevron (MUI `NavigateNextOutlined`) | 18px | `#808B9E` `text.disabled` |

- Gap between every part: 8px.
- A level with its own page is a link: darker and underlined on hover. A sidebar group, such as Identities, has no page, so it is plain grey text.
- When space runs out, only the last level is cut, with an ellipsis and the full name on hover.

## 3. Right Group

Order: notifications, console switcher, account. The gap is 16px on both sides of the switcher, measured from
the bell's 36px hover area and not from the bell icon.

| Item | Spec |
|---|---|
| Notifications button | 36 × 36px, radius 8px, icon 20px `#44546F` |
| Unread count | 16px high, at least 16px wide, 4px from the button's right edge, 0 from its top. 12px / 600, white on `#EB5424`, 2px white ring. Shows 99+ above 99, hidden at 0 |
| Console switcher | 36px high, radius 8px, 1px `#E1E4E8` border, padding 4px left and 10px right, 8px between parts |
| Switcher icon tile | 28 × 28px, radius 6px, `#F9FAFB`, icon 16px `#44546F` |
| Switcher label | 14px / 20px, weight 500, `#172B4D` |
| Switcher arrow (MUI `ExpandMoreOutlined`) | 18px `#44546F` |
| Account avatar | 32px circle, `#FFF4EE`, letter 16px / 600 `#EB5424`, no outline |

## 4. Console Menu

| Property | Value |
|---|---|
| Position | 8px below the button, right edges aligned |
| Panel | 340px wide, radius 8px, 1px `#E1E4E8` border, `elevation.lg` |
| Row | 52px high, radius 8px, 8px padding, 10px between icon and text |
| Row icon tile | 36 × 36px, radius 6px, `#F9FAFB`, icon 18px `#44546F` |
| Row name | 13px / 18px, weight 600, `#172B4D` |
| Row description | 12px / 16px, weight 400, `#44546F` |
| Current console | Row shaded `#F9FAFB`. No check mark |

Admin, Reviewer and End User come first, then a line, then Email Template, UX Research and Design System. The last
three belong to this prototype and are not needed in the product.

Choosing a console opens its dashboard. Choosing the current one only closes the menu. A reviewer or end-user page
always shows its own console, even when opened from a link.

## 5. States

| State | Look |
|---|---|
| Hover, or menu open (bell and switcher) | Background `#F9FAFB` `surface.hover` |
| Keyboard focus (all items) | 2px `#EB5424` outline, 2px away, following the item's own shape |

## 6. Accessibility

- The breadcrumb is a `nav` labeled Breadcrumb, and its last level has `aria-current="page"`.
- Labels: "Notifications, 8 unread", "Admin Console. Switch Console", "Account Menu".
- Each button has `aria-haspopup` and `aria-expanded`. Icons and the count are hidden from screen readers.
