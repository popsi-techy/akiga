# SAMA CSF Evidence Packages: Dev Handoff

> Supersedes `sama-evidence-v2-handoff.md`. Every value below was measured from the running page on
> 2026-12-01 at a 1440 × 900 viewport, or read from the token source.

- **Route:** `/iga/reports/compliance/sama-csf`
- **Source:** `apps/design-system/src/components/product/reports/ComplianceFrameworkWorkspace.tsx`
  (layout `v2`), with `ReportPreviewDrawer.tsx`, `useSealPackage.tsx`, DS `PeriodPicker`
  (`variant="dropdown"`), `Modal`, `InfoBanner`, `StackedBar`, `JobProgress`
- **Font:** DM Sans (variable). Clause references use the system monospace (`ui-monospace`).
- **Type:** size / line-height / weight. **Units:** px. Borders render at 1 (0.8 on a 1.25× display).
- **Colours** are Design System tokens; the hex is what each token resolves to today. Build with the
  token, not the hex.

## 1. Tokens

### Colour

| Token | Hex | Used for |
|---|---|---|
| `brand.primary` | `#EB5424` | Generate Package button, header icon, selected report border, scope option wash text, clause outline flash |
| `brand.subtle` | `#FFF4EE` | Header icon tile, report tiles, selected scope option, focus ring |
| `text.primary` | `#172B4D` | Titles, values, body text in notes and banners |
| `text.secondary` | `#44546F` | Descriptions, labels, legend labels, section overline, counts in brackets |
| `text.tertiary` | `#54637B` | Report ID line, small meta |
| `text.link` | `#1565C0` | Learn About SAMA CSF 3.3.5, View Package, Learn More, View Package History, suggestion chips |
| `text.inverse` | `#FFFFFF` | Text on the brand button |
| `surface.default` | `#FFFFFF` | Cards, report cards, suggestions panel, modal |
| `background.subtle` | `#F9FAFB` | Grey inner cards, footer strip, clause cards, table header |
| `border.default` | `#E1E4E8` | Card, control, tag and chip borders; header strip rule |
| `border.subtle` | `#E6E8EC` | Readiness card footer rule |
| `border.strong` | `#C4C9D2` | Hover borders, tree connector lines |
| `icon.default` | `#44546F` | Chevrons |
| `icon.subtle` | `#808B9E` | ⓘ icons |
| `status.success.fill` / `.mark` | `#12855A` | Evidenced bar segment and legend dot |
| `status.success.subtle` / `.border` / `.fg` | `#F0FFF4` / `#68D391` / `#00695C` | Evidenced chip |
| `status.warning.mark` | `#FACC15` | Partial bar segment, legend dot, chip dot |
| `status.warning.subtle` / `.border` / `.fg` | `#FFFBEC` / `#FFE794` / `#856404` | Partial chip; suggestions lightbulb (`fg`) |
| `status.warning.wash` | `#FFFDF6` | Gap banner background (border `#FFE794`, title + icon `#856404`) |
| `status.danger.fill` / `.mark` | `#DC2F2F` | Not Available bar segment and legend dot |
| `status.danger.subtle` / `.border` / `.fg` | `#FEF5F5` / `#FEB2B2` / `#C53030` | Not Available chip, failed text |
| `status.info.wash` / `.border` / `.fg` | `#FAFCFF` / `#90CAF9` / `#0D47A1` | Blue info notes (preview note, coverage note); modal footer note text |

### Type

| Style | Spec | Used for |
|---|---|---|
| `h3` | 20 / 28 / 600 | Readiness figure "1 of 5" |
| `h4` | 18 / 26 / 600 | Page title, "New Evidence Package" |
| `h5` | 16 / 24 / 600 | Modal title, preview title |
| `body-strong` | 14 / 20 / 600 | Card titles, accordion titles, clause node titles |
| `body` | 14 / 20 / 400 | "Control Considerations Evidenced" |
| `body-sm` / `-medium` / `-strong` | 13 / 18 / 400 · 500 · 600 | Descriptions, links (500), list titles (600) |
| `caption` / `-medium` | 12 / 16 / 400 · 500 | Chips, facts, Report ID, refs |
| `overline` | 12 / 16 / 600, tracking 0.72, uppercase | Section 2 heading |

### Radius, elevation, motion

| Token | Value | | Token | Value |
|---|---|---|---|---|
| `radius.xs` | 4 | | `elevation.md` | `0 4px 8px -2px rgba(23,43,77,.08), 0 2px 4px -2px rgba(23,43,77,.04)` |
| `radius.sm` / `avatar` | 6 | | `elevation.lg` | `0 12px 16px -4px rgba(23,43,77,.08), 0 4px 6px -2px rgba(23,43,77,.04)` |
| `radius.md` | 8 | | Chevron rotate | 200ms |
| `radius.lg` | 12 | | Clause outline flash | 1800ms ease-out (see §8) |
| `radius.xl` (modal) | 16 | | Bar fill | 200ms width |
| `radius.pill` | 9999 | | | |

## 2. Page Layout

| Part | Spec |
|---|---|
| Frame | Product shell. `<main>` pads 24 top/bottom and `--ds-page-gutter` left/right: 32 up to a 1600 content width, then grows so content stays **1600 max, centred** (ADR-0039). |
| Header strip | Full frame width, bg `#FFFFFF`, padding 12 *gutter* 0, bottom rule 1 `#E1E4E8`. Fixed; only the body under it scrolls. |
| Body grid | ≥1024: main column flexible + side column **320**, gap **24** (main measured 792 at 1440). Below 1024 the side card stacks under the main column. Body padding 20 *gutter*. |
| Side card | Sticky to the top of the scroll area. |
| Main column rhythm | Section heading → 12 → scope row → 12 → readiness card → 32 → Section 2 overline → 12 → note → 12 → accordions (12 apart). |

## 3. Header

| Part | Spec |
|---|---|
| Icon tile | 40 × 40, radius 6, bg `#FFF4EE`, icon 20 `#EB5424` (`VerifiedUserOutlined`) |
| Title | "SAMA CSF Evidence Packages", `h4` `#172B4D`, 12 right of the tile |
| Description | "Evidence from IGA reports for clause 3.3.5, Identity and Access Management.", `body-sm` `#44546F` |
| Right link | "Learn About SAMA CSF 3.3.5", `body-sm-medium` `#1565C0`, radius 6 focus box, underline on hover. Opens the About SAMA Control Considerations modal. |

## 4. Section 1: New Evidence Package

| Part | Spec |
|---|---|
| Heading | "New Evidence Package", `h4` `#172B4D` |
| Row | 12 below. Scope dropdown left, **Generate Package** right; the button wraps under, still right-aligned, when narrow. |

### Scope dropdown (`PeriodPicker variant="dropdown"`)

| Part | Spec |
|---|---|
| Trigger | Height 36, padding 0 8 0 12, gap 12, radius 8, border 1 `#E1E4E8` (hover `#C4C9D2`, open `#EB5424`), bg `#FFFFFF`. Text `body-sm`: "Scope:" `#44546F` · "Last Quarter" `body-sm-medium` `#172B4D` · "(Jul 1, 2026 – Sep 30, 2026)" `#44546F`. Chevron 18 `#44546F`, rotates 180° open. |
| Panel | Same width as the trigger (343 at 1440), 8 below, radius 12, border 1 `#E1E4E8`, shadow `elevation.lg`, no padding. |
| Options | Last Month · Last Quarter · Year to Date · Custom Range. Each row height 34, padding 8 12: name `body-sm-medium` `#172B4D`, its dates under/beside in `caption` `#44546F`. Hover `#F9FAFB`. **Selected: bg `#FFF4EE`, no check mark.** |
| Custom Range | Opens the calendar view inside the panel with a back header ("← Custom Range"), From/To boxes, the calendar and a Cancel / Apply footer (Apply disabled until both ends are set). Future days disabled. |
| Dates | Relative to today: Last Month = the previous calendar month; Last Quarter = the previous calendar quarter; Year to Date = Jan 1 – today. |

### Generate Package button

Primary. Height 36, padding 4 16, radius 8, bg `#EB5424` (hover darker brand), text `body-sm-medium`
13/20/500 `#FFFFFF`, start icon 18 `NoteAddOutlined`. Opens the **Review and Generate Package**
modal (§7). Disabled while a package is generating, tooltip: "A package is already being
generated. Wait for it to finish, or cancel it, to generate another."

### Generating progress row

Unchanged from V2 (§ "Generating Progress"): between the scope row and the readiness card, radius 8,
border 1 `#E1E4E8`, padding 10 12; tile 32 radius 6 (running `#FFF4EE`/`#EB5424`, done
`#F0FFF4`/`#12855A`, failed `#FEF5F5`/`#C53030`); bar 4 high, track `#E1E4E8`, fill `#12855A`.

### Readiness card

| Part | Spec |
|---|---|
| Card | Radius 12, border 1 `#E1E4E8`, bg `#FFFFFF`, clips children. |
| Inner area | Padding 8; the grey sub-cards stack 4 apart. |
| Top grey card | bg `#F9FAFB`, radius 8 8 0 0, padding 10 12, gap 16. Left: "Evidence Readiness of the New Package:" `body-strong` `#172B4D`. Right, gap 12: status chip + ⓘ 16 `#808B9E` (gap 8), then "View Package" `body-sm-medium` `#1565C0` (opens the Review modal). |
| Middle grey card | bg `#F9FAFB`, padding 12. Figure "1 of 5" `h3` `#172B4D`, 8, "Control Considerations Evidenced" `body` `#44546F`, ⓘ 16 `#808B9E` (same tooltip as the chip). |
| Bar | 8 below the figure. Height 4, pill, track `#F9FAFB`. Segments with 2 gaps, widths proportional: Evidenced `#12855A`, Partial `#FACC15`, Not Available `#DC2F2F`. Hover dims a segment to 80% and shows its count. |
| Legend | 12 below, gap 20. Dot 8 round in the segment colour, count `body-sm` 600 `#172B4D`, label `body-sm` `#44546F`. |
| Suggestions row | Last grey card: bg `#F9FAFB`, radius 0 0 8 8, padding 12. Only when something is Partial or Not Available. |
| Footer strip | Top rule 1 `#E6E8EC`, bg `#F9FAFB`, padding 12 16. ⓘ 16 `#808B9E`, 8, "A package is audit evidence, not a certification." `body-sm` `#44546F`, then "Learn More" `body-sm-medium` `#1565C0` (opens Scope and Limitations). |

**Status chip** (pill, padding 2 8, gap 6, `caption-medium` 12/16/500, dot 6):

| State | Background | Border | Text | Dot |
|---|---|---|---|---|
| Evidenced | `#F0FFF4` | `#68D391` | `#00695C` | `#12855A` |
| Partial | `#FFFBEC` | `#FFE794` | `#856404` | `#FACC15` |
| Not Available | `#FEF5F5` | `#FEB2B2` | `#C53030` | `#DC2F2F` |

**Readiness tooltip** (chip ⓘ and figure ⓘ), written for this package and scope:

- Partial: "This package would be partially evidenced: 1 of 5 control considerations IGA covers has
  full evidence for the selected scope, and 4 Partial. It can still be generated, and records each gap."
- Evidenced: "This package would be fully evidenced: all 5 control considerations IGA covers have
  evidence for the selected scope."
- None: "This package would have no full evidence: none of the 5 control considerations IGA covers
  has full evidence for the selected scope. Widen the scope or close the gaps first."
- The second clause names only the statuses that occur: "4 Partial", "1 Not Available", or "4 Partial and 1 Not Available".

### Suggestions (inside the readiness card)

| Part | Spec |
|---|---|
| Header button | Full width, no padding, gap 12, radius 6 focus box. Lightbulb 18 `#856404` (`LightbulbOutlined`), 8, label `body-sm-medium` `#172B4D`: "Suggestions for Partial Control Considerations" + " (4)" in `#44546F`. Chevron 20 `#44546F` at the right, rotates 180° over 200ms. **Closed by default.** |
| Label wording | Names only the statuses present: "…for Partial…", "…for Not Available…", or "…for Partial and Not Available…". |
| Panel | 10 below the header. Radius 8, border 1 `#E1E4E8`, bg `#FFFFFF`, padding 12. |
| Instruction | `body-sm` `#44546F`: "These control considerations are partially evidenced. Select one to see how to complete it." ("…partially evidenced or not available…" when both occur.) |
| Chips | 8 below, wrap, gap 6. Each a button: radius 4, border 1 `#E1E4E8`, bg `#FFFFFF`, padding 2 8, gap 6, text `#1565C0`: ref in monospace `caption` ("4.b.6"), then the short name `caption-medium` ("Periodic Access Review"). Hover: border `#C4C9D2`, bg `#F9FAFB`. No arrows, no hover tooltip. |
| Click | Opens "Evidenced by IGA", opens the clause's parent nodes, scrolls it to the centre, then flashes a brand outline around the clause card (§8). |

## 5. Section 2: Control Considerations and Their Reports

| Part | Spec |
|---|---|
| Heading | "CONTROL CONSIDERATIONS AND THEIR REPORTS WITHIN THE SELECTED SCOPE", `overline` `#44546F`. 32 below the readiness card. |
| Coverage note | 12 below. Radius 12, border 1 `#90CAF9`, bg `#FAFCFF`, padding 14 16, gap 10. Icon 18 `#0D47A1`. Body `body-sm` `#172B4D`: "The 20 control considerations of 3.3.5 are grouped below by what evidences them: 5 by IGA, each with the reports that go into the package, and 15 by other systems, which stay outside it." Numbers follow the scope. |
| Accordion cards | Two, 12 apart, 12 below the note. Both start closed. |

### Accordion card

| Part | Spec |
|---|---|
| Card | Radius 12, border 1 `#E1E4E8`, bg `#FFFFFF`. |
| Header button | Padding 12 16, gap 12, radius 12, hover `#F9FAFB`. Title `body-strong` `#172B4D`, description `body-sm` `#44546F` 2 below. Chevron 20 `#44546F` top right, rotates 180° in 200ms. |
| Card 1 | "Evidenced by IGA (5)" · "1 evidenced in full, 4 with gaps to close. Each lists the IGA reports that evidence it." |
| Card 2 | "Evidenced Outside IGA (15)" · "Evidenced by policy records, the authentication provider, the PAM system and other sources. Not part of this package." |
| Body | Top rule 1 `#E1E4E8`, padding 12. Holds the clause tree. |

### Clause tree

| Part | Spec |
|---|---|
| Heading node (3.3.5, 4, 4.a, 4.b, 4.f) | Button. Radius 8, border 1 `#E1E4E8`, bg `#FFFFFF`, padding 12, hover `#F9FAFB`. Grid `auto · 1fr · auto`, column gap 12: ref tag · title (`body-strong` `#172B4D`) with the verbatim SAMA text under it (`body-sm` `#44546F`) · chevron 20. Root open, the rest closed. |
| Ref tag | e.g. `4.b.6`. `ui-monospace` 12/16/400, `#44546F`, bg `#FFFFFF`, border 1 `#E1E4E8`, radius 4, padding 0 6, height 18, 1 down from the text top. |
| Children | Indent 16; each child padded 24 left, 8 between children. |
| Connectors | 1 `#C4C9D2`. A vertical line down the left of each level, stopping at the last child, and an elbow into each child: 16 wide, 30 tall, bottom-left radius 8, starting 8 above the child. |
| Clause card (IGA) | bg `#F9FAFB`, radius 8, padding 12. Same grid: ref tag · short title `body-sm-medium` `#172B4D` with the verbatim text `body-sm` `#44546F` 2 under · status chip. Report cards start 10 under the text, aligned with it (column 2 to the end). |
| Report card | bg `#FFFFFF`, border 1 `#E1E4E8`, radius 8, padding 10 12, gap 12. Tile 24 radius 6 (`#FFF4EE` / `#EB5424`; grey `#F8F8FA` / `#44546F` when Not Available) with `DescriptionOutlined`. Name `body-sm-medium` `#172B4D`; "Report ID: E05" `caption` `#54637B`. Preview eye 18 (tertiary icon button, tooltip "Preview Report") at the right when the report has a page. Cards 8 apart. |
| Gap banner | Inside the report card, 10 under it: `InfoBanner tone="warning" layout="stacked"`. Radius 8, border 1 `#FFE794`, bg `#FFFDF6`, padding 10 12. Icon 18 `#856404`. **Title** = why it falls short, `body-sm` 600 `#856404` (e.g. "Access Certification (E05) has no data in this scope."). **Body** = "To complete it: …", `body-sm` `#172B4D` (e.g. "To complete it: Close an access review campaign in this period, or widen the scope."). When there is no fix, the reason alone is the body. |
| No reports | Dashed border 1 `#E1E4E8`, radius 8, padding 10 12: "No report is tagged with this clause." `body-sm` `#44546F`. |
| Clause card (outside IGA) | Same card, no chip or reports. Title, verbatim text, then the source sentence `caption` `#54637B`, 6 below. |

Short titles per control consideration live in `SAMA_TITLES` (`apps/design-system/src/data/reports.ts`).
Gap reasons and fixes come from `gapReason` / `gapNote` / `gapFix` in the same file.

## 6. Side card: Last Generated Package

| Part | Spec |
|---|---|
| Card | Width 320, radius 12, border 1 `#E1E4E8`, bg `#FFFFFF`, padding 16. Sticky. |
| Heading | "Last Generated Package", `body-strong` `#172B4D` |
| Facts box | 12 below. bg `#F9FAFB`, radius 8, padding 12. Two-column list, row gap 10, column gap 16. Label `caption` `#44546F`, value `caption-medium` `#172B4D`. Rows: Package ID (copyable) · Period (+ warning icon 14 `#856404` with a tooltip when it differs from the selected scope) · Readiness (chip + ⓘ) · Generated On ("Sep 16, 2026 · 10:03 AM") · Generated By (round avatar 20 + name + ⓘ person card). |
| Buttons | 16 below, gap 8. **Download**: secondary, height 36, padding 3 16, radius 8, border 1 `#E1E4E8`, `body-sm-medium` `#172B4D`, icon 18 `FileDownloadOutlined`, fills the row; spinner while downloading. **View**: secondary icon-only 36, ⓘ 18, tooltip "View Package", opens Package Details. |
| History link | Centred, 12 below the box. `HistoryOutlined` 16, 4, "View Package History (3)" `body-sm-medium` `#1565C0`, padding 1 6, radius 6. Opens the Package History drawer (960). |
| Download rows | Stack 12 below the link, 8 apart, newest first. Same anatomy as the progress row; Try Again sits under the text when failed. |
| Empty | "No package generated yet." `body-sm` `#44546F`, no buttons. |

## 7. Modals and drawers

### Review and Generate Package (from Generate Package or View Package)

| Part | Spec |
|---|---|
| Modal | Wide two-pane modal, radius 16, bg `#FFFFFF` (1200 wide at a 1440 viewport). Header ends with a 1 `#E1E4E8` rule. |
| Header | Icon tile 36, radius 6, bg `#FFF4EE`, `Inventory2Outlined` `#EB5424`. Title "Review and Generate Package" `h5` 16/24/600 `#172B4D` + status chip (gap 10). Subtitle line `body-sm`: "Scope Last Quarter (Jul 1, 2026 – Sep 30, 2026) • Evidenced 1 of 5 control considerations" (leads `#44546F`, values `#172B4D`). Close × top right. |
| Left pane | List of the reports going in. Heading "Preview Reports Included (6)" `body-sm-strong`. Search "Search reports e.g. Access Certification" (height 36). Rows 80 high, radius 8: letter avatar (brand tint), name `body-sm-medium`, "Report ID: E02" `caption` `#54637B`, then the clause refs it evidences as ref tags. **Selected: border 1 `#EB5424`, bg `#FFFFFF`. Unselected: no border, transparent; hover `#F9FAFB`.** The first report is selected on open. |
| Right pane | "Preview for **Access Assignment Register** (Report ID: E02)" `h5`. Under it the readiness of what it evidences: "Partial: 4.a" (status word in the state colour, ref tag). Then the report table, **first 4 rows only**: header cells bg `#F9FAFB`, `body-sm` `#44546F`, padding 10 16, height 44; body cells `body-sm` `#172B4D`, padding 10 16, row height ~49; person cells with a round letter avatar. Scrolls sideways when wide. |
| Preview note | 12 under the table. Blue info note: radius 12, border 1 `#90CAF9`, bg `#FAFCFF`, padding 14 16. Title "Previewing 4 of 90 Rows" `body-sm-strong` `#0D47A1`, body `body-sm` `#172B4D`: "The first 4 rows are shown so you can check the report's columns and data. The generated package includes all 90 rows. You can open the full report to view the complete data." Action "Open Full Report" `body-sm-medium` `#1565C0` + `OpenInNew` 16, opens the report page in a new tab. No fade or shadow over the table. |
| Footer | Left: `InfoOutlined` 16 + "The package is generated as one ZIP file containing all 6 reports." `body-sm` `#0D47A1` (no box). Right: Cancel (secondary) · **Generate Package** (primary, `NoteAddOutlined` 18). Generating closes the modal and starts the progress row. |
| Package Details | Same modal, read-only, title "Package Details" + its chip; subtitle Package · Period · Generated · By. Footer: Close · Download (primary). |

### Report preview drawer (eye icon on a report card)

Drawer 960 wide, `disablePadding`. Header icon `DescriptionOutlined` 22 `#EB5424`, title = report
name, subtitle "Report ID: E05 · 90 rows". Body: the same 4-row table and the same blue
"Previewing 4 of N Rows" note with Open Full Report. Opening it from a modal hides the modal;
closing the drawer brings the modal back.

### Other

| Surface | Spec |
|---|---|
| About SAMA Control Considerations | Modal 560. Two paragraphs, then the status chips with one line each in a `#F9FAFB` box, radius 8, padding 12. Footer: Close. |
| Scope and Limitations (Learn More) | Modal 560, what a package is and is not. Footer: Close. |
| Package History | Drawer 960 (`HistoryOutlined`). Search 280 "Search packages e.g. PKG-1B84". Columns: Package ID 18% · Period Covered 18% · Generated 17% · Generated By 17% · Outcome 10% · Status 10% · Actions 10% (right, pinned). |

## 8. Interactions and motion

| Element | Trigger | Behaviour | Duration | Easing |
|---|---|---|---|---|
| Chevrons (scope, suggestions, accordions, nodes) | Open / close | Rotate 180° | 200ms | default |
| Suggestion chip | Click | 1) open "Evidenced by IGA" and the clause's parent nodes; 2) `scrollIntoView({ behavior: 'smooth', block: 'center' })` at 80ms and again at 350ms (a closed section needs a moment to lay out); 3) at 700ms, flash the clause card | — | — |
| Clause outline flash | After the scroll | `box-shadow: 0 0 0 2px #EB5424`, held to 65% of the time, then fades to transparent. On the clause's own card (`:scope > div`), so it follows the 8 radius and moves nothing. | 1800ms | ease-out |
| Bar segment | Hover | Dims to 80%, tooltip with the count | — | — |
| Scope option | Pick | Closes the panel; figure, bar, legend, chips, suggestions, accordion counts, note and modal all update at once | — | — |
| Progress / download bar | Progress | Width animates | 200ms | — |

## 9. States and edge cases

| Case | Behaviour |
|---|---|
| All evidenced | Chip Evidenced; no suggestions row; card 1 description drops the gaps clause. |
| Some Not Available | Not Available segment, legend and chip appear; the suggestions label and instruction name both statuses. |
| Nothing generated yet | Side card shows the empty line, no buttons. |
| Last package covers another period | Warning icon 14 `#856404` next to its Period, tooltip saying it is not the selected scope. |
| Generating | Generate Package disabled with tooltip; progress row visible; history row In Progress. |
| Failed generation | Progress row Failed with reason and Try Again; history row Failed, outcome "—", download disabled. |
| Long report name | One line, ellipsis (list rows, report cards). Clause text wraps. |
| Wide report table | The preview scrolls sideways; columns keep their widths. |
| Report with no rows | Preview note is not shown; table empty state. |

## 10. Responsive

| Width | Changes |
|---|---|
| > 1664 (content 1600 + gutters) | Content caps at 1600, centred; header rule runs edge to edge. |
| 1024 – 1664 | Default: main column + 320 side card, 32 gutters. |
| < 1024 | Side card stacks under the main column (not sticky). Scope row wraps; Generate Package moves under, right-aligned. |
| Modal < 1024 | Panes stack: report list above the preview. |

## 11. Accessibility

- Every link, chip, chevron and tree node is a `button` with a 2 focus ring `#FFF4EE`.
- Accordions and the suggestions header expose `aria-expanded`; suggestions use `aria-controls="readiness-gaps"`.
- Suggestion chips: `aria-label="Go to 4.b.6, Periodic Access Review"`.
- Preview eye: `aria-label="Preview Access Certification"`, tooltip "Preview Report".
- Tooltips open on hover and keyboard focus; ⓘ icons are focusable.
- Colour is never alone: every status has its word (chip label, legend label).
- Focus order: header link → scope → Generate Package → View Package → suggestions → Learn More → accordions → tree → side card.

## 12. Copy rules

- Title Case for names (headings, buttons, labels, tabs); sentence case for sentences; American English; no contractions.
- Counts in headings sit in brackets: "Evidenced by IGA (5)", "Preview Reports Included (6)".
- Date ranges use an en dash ("Jul 1, 2026 – Sep 30, 2026"); date and time join with " · ".
- A gap is told once, where it is: suggestions only point to clauses; the reason and the fix live in the clause's gap banner.
