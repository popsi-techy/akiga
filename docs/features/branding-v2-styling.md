# Branding v2 — styling spec

> Every colour, type style, size and state on the Branding v2 settings page: the brand editor
> on the left and the live preview on the right.
> Route: `/iga/configurations/branding-v2`. Source: `src/components/product/settings/BrandingSettingsPageV2.tsx`
> and `BrandingSettingsPage.tsx` (shared `BrandingFields`, `AssetCard`, `BrandCanvas`).
> Scope: `apps/design-system`. Hex values are the Design System tokens as they resolve in the
> running app (`tokens.ts`, `palette.ts`). If a token changes, the token wins over this doc.

---

## 1. Page anatomy

A full-bleed, two-pane canvas with no page scroll. Each pane has a 64 px header bar; only the
editor body scrolls and the preview area clips on its own.

```
┌──────────────── 480 px ────────────────┬─────────────── flex ───────────────────────────┐
│ Branding            [Reset ▾] [Save]   │ Live preview                 [Dashboard ▾]     │  64 px
├────────────────────────────────────────┼────────────────────────────────────────────────┤
│ Product name *                         │  ┌──────────────────────────────────────────── │
│ [ IGA                              ]   │  │ ● ● ●  [◐ Dashboard · IGA  ×]  +            │
│ BRAND ASSETS                           │  │ ‹ ›  (🔒 iga.xecurify.com/dashboard)        │
│ ⓘ Use a transparent background…       │  │ ┌──────┬────────────────────────────────── │
│ ┌ Logo ─────────────────────────┐      │  │ │ logo │ top bar                           │
│ │ [▢] logo-on-dark.svg   ⟳ 🗑  │      │  │ │ ▬▬   │ Dashboard                         │
│ └───────────────────────────────┘      │  │ │ ▬▬   │ [stat] [stat] [stat]              │
│ ┌ Monogram ─────────────────────┐      │  │ │ ▬▬   │ [ area chart ................ ]   │
│ ┌ Favicon ──────────────────────┐      │  │ │      │                                   │
└────────────────────────────────────────┴──┴─┴──────┴───────────────────────────────────┘
```

| Region | Size | Fill / border | Notes |
| --- | --- | --- | --- |
| Page canvas | Full bleed, viewport height | — | Cancels the console's page padding; nothing outside the two panes scrolls |
| Editor pane | 480 px wide, fixed | `#FFFFFF`, right border `#E1E4E8` | Body scrolls on its own; 24 px padding, 20 px between groups |
| Preview pane | Remaining width | `#F9FAFB` | Clips its content; the browser window runs off the right and bottom edges |
| Pane header bars | 64 px tall, 24 px side padding | `#FFFFFF`, bottom border `#E1E4E8` | Both headers share one baseline across the page |

---

## 2. Colour

Use the token in code, never the hex. The hex is listed so mocks and reviews match the build.

### 2.1 Text and icons

| Role | Token | Hex | Used for |
| --- | --- | --- | --- |
| Primary text | `text.primary` | `#172B4D` | Page titles, card titles, field values, file names |
| Secondary text | `text.secondary` | `#44546F` | Asset card descriptions, preview URL path |
| Tertiary text | `text.tertiary` | `#54637B` | "Brand assets" overline, file size |
| Disabled text | `text.disabled` | `#808B9E` | Reset when nothing has changed |
| Link | `text.link` | `#1565C0` | "Attach" in an empty drop zone (text-only controls are blue, never orange) |
| Icon | `icon.default` | `#44546F` | Reset split-button chevron |
| Subtle icon | `icon.subtle` | `#808B9E` | Replace / delete icons, attach clip, browser tab close and + marks |

### 2.2 Surfaces and borders

| Role | Token | Hex | Used for |
| --- | --- | --- | --- |
| Surface | `surface.default` | `#FFFFFF` | Pane headers, inputs, file rows, preview window and top bar |
| Subtle background | `background.subtle` | `#F9FAFB` | Asset cards, inner file row, preview pane, address pill |
| Hover | `surface.hover` | `#F9FAFB` | Icon buttons and the Reset split button on hover |
| Sidebar | `background.sidebar` | `#1E2C38` | Preview navigation (same as the real console sidebar) |
| Border | `border.default` | `#E1E4E8` | Pane dividers, inputs, file rows, drop zone, progress track |
| Subtle border | `border.subtle` | `#E6E8EC` | Preview window edge, stat and chart cards, skeleton bars |
| Strong border | `border.strong` | `#C4C9D2` | Preview chart line, disabled Save fill |
| Browser title bar | `color-mix(subtle 65%, border.default)` | `#F1F2F4` | Preview window's tab strip |

### 2.3 Brand and status

| Role | Token | Hex | Used for |
| --- | --- | --- | --- |
| Brand | `brand.primary` | `#EB5424` | Save changes fill when enabled. Fills only: 3.6:1 on white, too low for small text |
| Brand hover | `brand.primaryHover` | `#C9441E` | Save changes on hover; the only orange allowed for small text (4.85:1) |
| Brand pressed | `brand.primaryActive` | `#9E3416` | Save changes while pressed |
| Brand tint | `brand.subtle` | `#FFF4EE` | Focus ring on controls (`ring-brand-subtle`) |
| Info text | `status.info.fg` | `#0D47A1` | Info banner text |
| Info background | `status.info.subtle` | `#F5FAFE` | Info banner fill |
| Info border | `status.info.border` | `#90CAF9` | Info banner border |
| Info fill | `status.info.fill` | `#1976D2` | Drop zone border and text while a file is dragged over it |
| Success text | `status.success.fg` | `#00695C` | "Uploaded" under a file name |
| Success fill | `status.success.fill` | `#12855A` | Upload progress bar; green browser dot |
| Danger text | `status.danger.fg` | `#C53030` | Delete icon on hover; "Required" error on product name |
| Danger fill | `status.danger.fill` | `#DC2F2F` | Red browser dot |
| Warning fill | `status.warning.fill` | `#AF6400` | Amber browser dot |

### 2.4 Preview-only translucent values

| Element | Value | Notes |
| --- | --- | --- |
| Active nav row | `rgba(255,255,255,0.06)` | Row fill on the sidebar |
| Active nav icon / label | `rgba(255,255,255,0.45)` / `0.55` | Skeleton square and bar |
| Idle nav icon / label | `rgba(255,255,255,0.16)` / `0.14` | Skeleton square and bar |
| Window shadow | `0 30px 60px -20px rgba(16,24,40,0.28), 0 12px 24px -12px rgba(16,24,40,0.16)` | Lifts the browser window off the pane |

> **One colour rule for the preview:** the window is neutral greys only. The tenant's own marks
> (logo, monogram, favicon) are the one colour on screen, so a dashboard or login mock-up never
> competes with the brand being judged.

---

## 3. Typography

DM Sans Variable throughout. Each `text-*` class is a complete style (size, line height,
weight, tracking); never pair it with a separate font-weight utility (`npm run check:type`).

| Class | Size / line | Weight | Used for |
| --- | --- | --- | --- |
| `text-h4` | 18 / 26 | 600 | Pane titles: "Branding", "Live preview" |
| `text-body-strong` | 14 / 20 | 600 | Asset card titles; "Dashboard" and "Sign in to {name}" in the preview |
| `text-body-sm` | 13 / 18 | 400 | Drop-zone sentence, "Same as monogram" |
| `text-body-sm-medium` | 13 / 18 | 500 | File names, Reset label, "Attach" link |
| `text-caption` | 12 / 16 | 400 | Card descriptions, file meta, preview URL; banner text at 12 / 20 |
| `text-caption-medium` | 12 / 16 | 500 | Preview tab label, login field labels |
| `text-overline` | 12 / 16 | 600, +0.06em, uppercase | "Brand assets" group label |

---

## 4. Spacing, radius and elevation

### 4.1 Radius scale in use

| Radius | Token | Used for |
| --- | --- | --- |
| 6 px | `radius.sm` / `radius.avatar` | Icon buttons, file thumbnail |
| 8 px | `radius.md` | Inputs, file row, drop zone, banner, buttons, Select |
| 10 px (top only) | — | Preview browser tab |
| 12 px | `radius.lg` | Preview window, stat and chart cards |
| 16 px | `radius.xl` | Asset cards |
| 9999 px | `radius.pill` | Address bar, skeleton bars, browser dots, progress bar |

### 4.2 Elevation

- **None in the editor.** Asset cards separate by fill (`#F9FAFB`) and 8 px gaps, not shadow.
- **Window shadow** (see 2.4) on the preview browser window only.
- **Focus:** 2 px ring in `#FFF4EE`, inset on the split button segments.

### 4.3 Dimensions

| Element | Dimensions | Padding / gap |
| --- | --- | --- |
| Editor body | 480 px column | 24 px all sides; 20 px between product name and assets block |
| "Brand assets" overline | — | 8 px below; info banner 12 px below that |
| Asset card | Full column width | 16 px padding; 8 px between cards; description 2 px under title |
| File row (outer) | — | 12 px above, 10 px padding, 1 px border |
| File row (inner) | min-height 50 px | 8 px padding; 10 px between thumbnail and text |
| File thumbnail | 32 × 32 px, image contained | 4 px padding |
| Replace / delete buttons | 28 × 28 px, icon 18 px | 6 px apart |
| Empty drop zone | min-height 72 px | 12 px side padding, 8 px icon gap |
| Upload progress bar | 4 px tall, full width | 4 px above |
| Info banner | — | 12 × 10 px padding, 8 px icon gap |
| Reset split button | 32 px tall; chevron segment 32 px wide | 10 px label padding; 1 px divider `#E1E4E8` |
| Save changes | 36 px tall | 8 px after Reset |
| Preview screen Select | 160 px wide, small size | Right-aligned in the preview header |
| Preview window | Inset 32 px top and left; overruns right and bottom by 28 px | — |
| Browser tab | 220 × 36 px; favicon 16 px; close 13 px | 14 px side padding |
| Address bar | 32 px tall, up to 460 px; lock 13 px | 14 px side padding |
| Preview sidebar | 188 px wide; logo box 32 px tall (image max 150 × 26 px) | 12 × 16 px; nav rows 32 px, 4 px apart |
| Preview top bar | 48 px tall | 20 px side padding |
| Preview dashboard | 3 stat cards; chart fills remaining height (min 120 px) | 20 px padding; 12 px gaps |
| Preview login | Two equal halves: illustration / form | Form max 240 px wide; monogram max 36 px; fields 32 px tall, 12 px apart |

---

## 5. Components and states

Built from Design System components (`Input`, `Button`, `Menu`, `Select`, `Switch`,
`SettingsInfoBanner`) plus the page's own `AssetCard` and `BrandCanvas`.

### 5.1 Asset card (Logo, Monogram, Favicon)

| State | Appearance |
| --- | --- |
| Filled | Thumbnail, file name, "15 KB · Uploaded" ("Uploaded" in `#00695C`), replace and delete icons |
| Empty | Drop zone: clip icon, blue "Attach" link, "or drag and drop file" |
| Drag over | Border and text switch to `#1976D2`; copy reads "Drop here to attach" |
| Uploading | 4 px progress bar in `#12855A` on a `#E1E4E8` track |
| Hover | Icon buttons get `#F9FAFB`; delete icon turns `#C53030` |
| Favicon only | "Same as monogram" switch under the row; when on, the favicon follows the monogram and the file row hides |

### 5.2 Header actions

| Control | Behaviour |
| --- | --- |
| Reset | Returns the draft to the last save; disabled (`#808B9E`) when nothing changed |
| Reset menu (chevron) | One item, "Reset to default"; disabled when already default |
| Save changes | Disabled (`#C4C9D2` fill, `#44546F` text) until the draft differs and product name and monogram are set. Enabled: `#EB5424`, white text. Toast: "Branding saved. The navigation shows it now." |

### 5.3 Product name

- Required, max 40 characters; placeholder "Enter a name e.g. Identity Governance".
- Empty shows "Required" in `#C53030` and blocks Save.
- Drives the preview tab title ("Dashboard · IGA") and the login heading.

### 5.4 Live preview screen

| Option | Shows | URL in address bar |
| --- | --- | --- |
| Dashboard (default) | Sidebar with the logo, top bar, three stat cards, area chart | `/dashboard` |
| Login | Half illustration, half sign-in form: monogram, "Sign in to {name}", ID and Password fields, neutral button bar | `/login` |

Both follow the unsaved draft, so a change can be judged before saving.

---

## 6. Asset rules

| Asset | Formats | Recommended size | Max file | Shown in |
| --- | --- | --- | --- | --- |
| Logo | PNG, SVG | 180 × 32 px | 512 KB | Expanded navigation (on `#1E2C38`, so use a light-on-dark mark) |
| Monogram | PNG, SVG | — | 512 KB | Collapsed navigation; login preview |
| Favicon | PNG, SVG, ICO | 32 × 32 px | 512 KB | Browser tab (or the monogram, with "Same as monogram" on) |

> **Transparent backgrounds:** the info banner asks for them because the same files sit on the
> dark sidebar and on white surfaces. A logo with a white box shows as a white rectangle in the
> navigation.
