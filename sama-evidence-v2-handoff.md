# SAMA CSF Evidence Packages (V2 · Period First): Dev Handoff

> **Superseded** by `sama-report-handoff.md` (2026-12-01), which matches the current page.

- **Route:** `/iga/reports/compliance/sama-csf/v2`
- **Source:** `apps/design-system/src/components/product/reports/ComplianceFrameworkWorkspace.tsx` (layout `v2`), with `useSealPackage.tsx`, `PeriodPicker`, `JobProgress`, `StackedBar`
- **Font:** DM Sans. Type is written as size / line-height / weight.
- **Units:** px. Colours are the Design System tokens; the hex is what each token resolves to today.

## Tokens Used

| Token | Hex | Used for |
|---|---|---|
| `brand.primary` | `#EB5424` | Primary button, selected chip border, header icon |
| `brand.subtle` | `#FFF4EE` | Header avatar tile, running job tile, focus ring |
| `text.primary` | `#172B4D` | Titles, values |
| `text.secondary` | `#44546F` | Descriptions, labels, legend |
| `text.tertiary` | `#54637B` | Small meta text |
| `text.link` | `#1565C0` | All text links (Learn More, View Package, View Package History) |
| `text.inverse` | `#FFFFFF` | Text on brand fills |
| `border.default` | `#E1E4E8` | Card and control borders |
| `border.subtle` | `#E6E8EC` | Card footer divider |
| `border.strong` | `#C4C9D2` | Hover borders, tree connector lines |
| `background.subtle` | `#F9FAFB` | Grey cards inside cards, footer strips, hover |
| `surface.default` | `#FFFFFF` | Cards |
| `icon.default` | `#44546F` | Chevrons, icons |
| `icon.subtle` | `#808B9E` | ⓘ icons |
| `status.success.fill` | `#12855A` | Evidenced bar segment, download bar |
| `status.success.subtle` | `#F0FFF4` | Done job tile |
| `status.warning.solid` | `#FACC15` | Partial bar segment, Partial chip dot |
| `status.warning.subtle` / `.fg` | `#FFFBEC` / `#856404` | Partial chip bg / text (border `#FFE794`) |
| `status.danger.solid` | `#C53030` | Not Available bar segment, failed text |
| `status.danger.subtle` | `#FEF5F5` | Failed job tile |
| `status.info.border` / `.fg` | `#90CAF9` / `#0D47A1` | Blue info note border / title + icon (bg `#FAFCFF`) |

| Radius | Value | | Type style | Spec |
|---|---|---|---|---|
| `sm` | 6 | | `h4` | 18 / 26 / 600 |
| `md` | 8 | | `h3` | 20 / 28 / 600, tracking -0.2 |
| `lg` | 12 | | `body-strong` | 14 / 20 / 600 |
| `xl` | 16 | | `body` | 14 / 20 / 400 |
| `pill` | 9999 | | `body-sm` / `-medium` / `-strong` | 13 / 18 / 400 · 500 · 600 |
| `avatar` | 6 | | `caption` / `-medium` | 12 / 16 / 400 · 500 |
| | | | `overline` | 12 / 16 / 600, tracking 0.72, uppercase |

Popover shadow (`elevation.lg`): `0 12px 16px -4px rgba(23,43,77,.08), 0 4px 6px -2px rgba(23,43,77,.04)`.

## Page Layout

| Part | Spec |
|---|---|
| Shell padding | 24 32 |
| Breadcrumb | Reports › Compliance Reports › SAMA Cyber Security Framework (link) › **V2 · Period First** |
| Body grid | Two columns at ≥1024: main flexible, side 320, gap 24. Below 1024 the side card stacks under the main column. |
| Scrolling | Only the body scrolls; the header stays fixed. The side card is sticky to the top of the scroll area. |
| Main column rhythm | Section heading → 12 → controls → 12 → card. Between the two main sections: 32. |

## Page Header

| Part | Spec |
|---|---|
| Avatar | 40 × 40, radius 6, bg `#FFF4EE`, icon 20 `#EB5424` (Material `VerifiedUserOutlined`) |
| Title | "SAMA CSF Evidence Packages", `h4` `#172B4D` |
| Description | "Evidence from IGA reports for clause 3.3.5, Identity and Access Management.", `body-sm` `#44546F`, 1 below the title |
| Right link | "Learn About SAMA CSF 3.3.5", `body-sm-medium` `#1565C0`, underline on hover. Opens the "About SAMA Control Considerations" modal. |

## Section 1: New Evidence Package

| Part | Spec |
|---|---|
| Heading | "New Evidence Package", `h4` `#172B4D` |
| Period row | 12 below the heading. Scope button, then the three quick periods, gap 8. Review and Generate sits at the right of the row and wraps under it, still right-aligned, when the row is too narrow. |
| Scope button | Height 36, padding 0 8 0 12, radius 8, border 1 `#E1E4E8` (hover `#C4C9D2`, open `#EB5424`), bg `#FFFFFF`. Text `body-sm`: "Scope:" `#44546F` · period name `body-sm-medium` `#172B4D` · "(Apr 1, 2026 – Jun 30, 2026)" `#44546F`. Chevron 18 `#44546F`, turns 180° when open. Custom dates read "Custom Range". |
| Quick periods | Last Month · Last Quarter · Year to Date. Height 36, padding 0 10, pill, `caption` weight 500. Off: border `#E1E4E8`, text `#44546F`. On: border `#EB5424`, text `#172B4D`. One is always on unless a custom range is applied. |
| Review and Generate | Primary button, height 36, padding 4 16, radius 8, bg `#EB5424`, text `body-sm-medium` `#FFFFFF`, icon 18 `NoteAddOutlined`. Disabled while a package is generating, with tooltip "A package is already being generated. Wait for it to finish, or cancel it, to generate another." |

### Custom Range Popover (opens from the Scope button)

| Part | Spec |
|---|---|
| Panel | 8 below the button, radius 12, border 1 `#E1E4E8`, shadow `elevation.lg`, padding 16 |
| From / To | Two boxes, gap 8, arrow 16 between. Each: padding 6 12, radius 8, border 1 `#E1E4E8`. Label "FROM"/"TO" 11 uppercase `#54637B`, value `body-sm-medium` `#172B4D`. While only the start is set, From is `#EB5424` and To is dashed `#C4C9D2` reading "Pick an end day". |
| Calendar header | 280 wide. Prev/next 28 × 28, radius 8, chevron 18. The middle title is a button: "June 2026 ▾", `body-sm-strong`, radius 8, hover `#F9FAFB`. |
| Title levels | Days → click title → **Months** (3 × 4 grid of Jan…Dec, title "2026 ▾") → click title → **Years** (3 × 4 grid of 12 years ending at the current year, title "2015 – 2026"). Picking a year opens its months; picking a month opens its days. Arrows step a month / a year / 12 years. |
| Month and year tiles | Height 40, radius 8, `body-sm`. Selected: bg `#EB5424`, text `#FFFFFF`. Future: disabled `#808B9E`. |
| Day cells | 7 columns, height 36, radius 8. Start/end: bg `#EB5424`, white, 500. Between: band `#FFF4EE`, rounded at week edges. Future days disabled. |
| Footer | Top border 1 `#E1E4E8`, padding 12 16. Left: "91 days" (number 500 `#172B4D`, word `#44546F`). Right: Cancel (secondary) and Apply (primary, disabled until both ends are set). |

### Generating Progress (shows between the period row and the readiness card)

Shown only while a package is generating or just finished. Same anatomy as the File Attachment uploader row.

| Part | Spec |
|---|---|
| Row | Radius 8, border 1 `#E1E4E8`, bg `#FFFFFF`, padding 10 12, gap 10. 12 below the period row. |
| Tile | 32 × 32, radius 6. Running: bg `#FFF4EE`, icon 18 `#EB5424` (`Inventory2Outlined`). Done: bg `#F0FFF4`, drawn check `#12855A`. Failed: bg `#FEF5F5`, `ErrorOutlineRounded` `#C53030`. Canceled: bg `#F9FAFB`, `BlockRounded` `#44546F`. |
| Title | "Evidence Package", `body-sm-medium` `#172B4D` |
| Status line | `caption` `#54637B`. Running: "Generating · About 17 sec left • 15%". Done: "PKG-… · Partial readiness • **Generated**" (word `#12855A`). Failed: "**Failed**" `#C53030`, then the reason on its own line in `#C53030`. Canceled: "Stopped at 72%, nothing saved • Canceled". |
| Bar | Running only. Height 4, pill, track `#E1E4E8`, fill `#12855A`, width animates 200ms. |
| Action | Right side, small secondary button: **Download** when done, **Try Again** when failed. |
| Close | 28 × 28 icon button, × 16 `#808B9E`, hover `#172B4D` on `#F9FAFB`. Cancels while running (asks "Cancel Generation?" first), dismisses once finished. |
| Demo | First run fails at 40%, the next succeeds, alternating. A run takes 20 seconds. |

### Package Readiness Card

| Part | Spec |
|---|---|
| Card | 12 below the period row (or the progress row). Radius 12, border 1 `#E1E4E8`, bg `#FFFFFF`, clips its children. |
| Inner area | Padding 8, the two grey cards 4 apart |
| Top grey card | bg `#F9FAFB`, radius 8 on the top corners only, padding 10 12. Left: "Evidence Readiness of the New Package:" `body-strong` `#172B4D`. Right, gap 12: [Partial chip + ⓘ 16 `#808B9E`, gap 8] then "View Package" `body-sm-medium` `#1565C0` (opens the review modal). |
| Bottom grey card | bg `#F9FAFB`, radius 8 on the bottom corners only, padding 12 |
| Figure | "7 of 9" `h3` `#172B4D`, gap 8, "Control Considerations Evidenced" `body` `#44546F`, then ⓘ 16 `#808B9E` with tooltip "Counts the 9 control considerations IGA can evidence for this period. The 9 evidenced by other systems are not counted." |
| Bar | 8 below. Height 4, pill segments with 2 gaps: Evidenced `#12855A`, Partial `#FACC15`, Not Available `#C53030`. Segment widths are proportional; hover dims a segment to 80% and shows its count. |
| Legend | 12 below the bar, gap 20. Dot 8 round in the segment colour, count `body-sm` 600 `#172B4D`, label `body-sm` `#44546F`. |
| Footer strip | Top border 1 `#E6E8EC`, bg `#F9FAFB`, padding 12 16. ⓘ 16 `#808B9E`, gap 8, "A package is audit evidence, not a certification." `body-sm` `#44546F`, then "Learn More" `body-sm-medium` `#1565C0` (opens Scope and Limitations). |
| Chip (status) | Pill, padding 2 8, `caption-medium`. Partial: bg `#FFFBEC`, border `#FFE794`, text `#856404`, dot 6 `#FACC15`. |

## Section 2: Evidence Reports by Control Consideration

| Part | Spec |
|---|---|
| Heading | "EVIDENCE REPORTS BY CONTROL CONSIDERATION", `overline` `#44546F`. 32 below the readiness card. |
| Info note | 12 below. Radius 12, border 1 `#90CAF9`, bg `#FAFCFF`, padding 14 16. Icon 18 `#0D47A1`. Title "Clause 3.3.5 Coverage" `body-sm-strong` `#0D47A1`. Body `body-sm` `#172B4D`: "SAMA CSF 3.3.5 sets 18 control considerations for identity and access management. IGA evidences 9 of them: 7 in full and 2 with gaps to close. The other 9 rely on other systems, such as the access policy and the PAM system, and are not part of this package." Then "Learn More" `#1565C0` on its own line (opens About SAMA Control Considerations). |
| Accordion cards | Two, 12 apart, 12 below the note. Both start closed. |

### Accordion Card

| Part | Spec |
|---|---|
| Card | Radius 12, border 1 `#E1E4E8`, bg `#FFFFFF` |
| Header button | Padding 12 16, gap 12, hover `#F9FAFB`. Title `body-strong` `#172B4D`, description `body-sm` `#44546F` 2 below. Chevron 20 `#44546F` at the top right, rotates 180° over 200ms when open. |
| Card 1 | "Evidenced by IGA (9)" · "7 evidenced in full, 2 with gaps to close. Each lists the IGA reports that evidence it." |
| Card 2 | "Evidenced Outside IGA (9)" · "Evidenced by policy records, the authentication provider, the PAM system and other sources. Not part of this package." |
| Body | Top border 1 `#E1E4E8`, padding 12. Holds the clause tree. |

### Clause Tree (inside each accordion)

| Part | Spec |
|---|---|
| Root node | The clause, "3.3.5 Identity and Access Management", open by default |
| Heading node (3.3.5, 4, 4.b, 4.f) | A button. Radius 8, border 1 `#E1E4E8`, bg `#FFFFFF`, padding 12, hover `#F9FAFB`. Grid: ref tag · text · chevron 20, column gap 12. Starts closed. |
| Node text | With a short title: title `body-strong` `#172B4D`, verbatim SAMA text `body-sm` `#44546F` 2 below. Without one: `body-strong` (root, lettered items) or `body-sm-medium` (numbered items). |
| Ref tag | e.g. `4.b.6`. Monospace `caption`, `#44546F`, bg `#FFFFFF`, border 1 `#E1E4E8`, radius 4, padding 0 6, 1 down from the text top. |
| Children | Indent 16, each child padded 24 from its own line, 8 between children |
| Connectors | 1 `#C4C9D2`. A vertical line down the left of each level (stops at the last child) and a curved elbow into each child: 16 wide, 30 tall, bottom-left radius 8. |
| Item card (IGA) | bg `#F9FAFB`, radius 8, padding 12. Grid: ref tag · title (`body-sm-medium` `#172B4D`) with the verbatim text under it (`body-sm` `#44546F`) · status chip. Report cards start 10 under the text, aligned with it. |
| Report card | bg `#FFFFFF`, border 1 `#E1E4E8`, radius 8, padding 10 12, gap 12. Tile 24 radius 6 (`#FFF4EE` / `#EB5424`; grey for Not Available), name `body-sm-medium`, Report ID `caption` `#54637B`, preview eye 18 at the right. A shortfall shows as a warning or danger note with "Next Step: …". |
| Item card (outside IGA) | Same card without a chip or reports. Title, verbatim text, then the source sentence in `caption` `#54637B`, 6 below. |

Short titles per control consideration live in `SAMA_TITLES` (`apps/design-system/src/data/reports.ts`). The verbatim SAMA wording stays under each title.

## Side Card: Last Generated Package

| Part | Spec |
|---|---|
| Card | Width 320, radius 12, border 1 `#E1E4E8`, bg `#FFFFFF`, padding 16. Sticky. |
| Heading | "Last Generated Package", `body-strong` `#172B4D` |
| Facts box | 12 below. bg `#F9FAFB`, radius 8, padding 12. Two-column list, `caption`: label `#44546F`, value `caption-medium` `#172B4D`, rows 10 apart. Order: Package ID (copyable), Period (warning icon 14 `#856404` with tooltip when it is not the selected scope), Readiness (chip + ⓘ), Generated On ("Sep 16, 2026 · 10:03 AM"), Generated By. |
| Buttons | 16 below the list, gap 8. **Download**: secondary, small, fills the row, icon 18 `FileDownloadOutlined`; shows a spinner while downloading. **View**: secondary, small, icon only, ⓘ 18, tooltip "View Package"; opens Package Details. |
| History link | Centred, 12 below the box. `HistoryOutlined` 16 + "View Package History (3)", `body-sm-medium` `#1565C0`. Opens the Package History drawer. |
| Downloads | Cards stack 12 below the link, 8 apart, newest first (see Download Row). |

### Download Row (compact)

| Part | Spec |
|---|---|
| Row | Radius 8, border 1 `#E1E4E8`, bg `#FFFFFF`, padding 10 12, gap 10 |
| Tile | 32 × 32, radius 6, same states as the Generating row (running icon `FileDownloadOutlined`) |
| Title | "PKG-1B84C955-D6D.zip", `body-sm-medium` `#172B4D`, one line with ellipsis |
| Status line | `caption` `#54637B`. Running: "Downloading · About 3 sec left • 22%". Done: "4.2 MB • **Downloaded**" (`#12855A`). Failed: "**Failed**" `#C53030`, then "The connection was interrupted." `#C53030`. |
| Bar | Running only: 4 high, pill, track `#E1E4E8`, fill `#12855A` |
| Try Again | Failed only. Small secondary button **under** the text, 8 below, left-aligned (the column is too narrow for it on the right). |
| Close | 28 × 28, × 16 `#808B9E`, top right. Dismisses a finished row; not shown while running. |
| Demo | 4.5 seconds per download. The first attempt fails at 45%, the next succeeds, alternating. A retry replaces that package's row. |

## Modals and Drawers

| Surface | Spec |
|---|---|
| Generate Package (from Review and Generate or View Package) | Modal 560 wide, icon `Inventory2Outlined`. Subtitle "Review what the package will contain before it is generated." Outlined info rows: **Scope** "Last Quarter (Apr 1, 2026 – Jun 30, 2026)" (dates `#44546F`), Expected Outcome (chip), Control Considerations Evidenced "7 of 9". Then "Reports Included (6)" `body-sm-strong` and one bordered card per report (avatar, name, Report ID, "Evidences" + ref tags, preview eye). Footer: Cancel · **Generate Package** (primary). |
| Package Details (from the side card ⓘ) | Same modal, read-only. Title "Package Details", subtitle "What the last generated package holds. It is sealed, so it can only be downloaded." Rows: Package ID, Period, Readiness, Generated On, Generated By. Same report list. Footer: Close · **Download** (primary, closes the modal and starts the download). |
| About SAMA Control Considerations | Modal 560. Two paragraphs, then the four status chips with one line each, in a `#F9FAFB` box, radius 8, padding 12. Footer: Close. |
| Evidenced Outside IGA | Modal 600 listing the items of a blue note: ref tag, title, verbatim text, source. |
| Package History | Drawer 960, header icon `HistoryOutlined`. Search "Search packages e.g. PKG-1B84" 280 wide. Table columns: Package ID 18% · Period Covered 18% · Generated 17% · Generated By 17% (round person avatar 24 + email; "Scheduler" with a square clock tile) · Outcome 10% · Status 10% · Actions 10%, right-aligned (download icon button; spinner while downloading; disabled for unfinished packages). |
| Report preview | Right drawer from any eye icon. Opening it from a modal hides the modal; closing the preview brings the modal back. |

## States and Behaviour

| Case | Behaviour |
|---|---|
| Change of scope | Readiness figure, bar, legend, chip, accordion counts and the Generate modal update at once. The side card shows a warning icon if the last package covers a different period. |
| All evidenced | Chip reads Evidenced; card 1 description drops the gaps clause. |
| Nothing generated yet | Side card shows "No package generated yet." `body-sm` `#44546F`, no buttons. |
| Generating | Review and Generate disabled with tooltip; progress row visible; package appears in history as In Progress. |
| Failed generation | History row status Failed, outcome "—", download disabled. |
| Keyboard | Every link, chevron, chip and tree node is a button with a 2 focus ring `#FFF4EE`. Accordions expose `aria-expanded`. |

## Copy Rules

- Title Case for names (headings, buttons, labels, tabs); sentence case for sentences.
- No contractions, no em dashes in sentences; date ranges use an en dash, date and time join with " · ".
- Counts in headings sit in brackets: "Evidenced by IGA (9)".
