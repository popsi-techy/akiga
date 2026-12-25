# ISO/IEC 27001, Reports and Their Package Status: Dev Handoff

- **Route:** `/iga/reports/compliance/iso-27001`
- **Covers:** only the section "Reports and Their Package Status Within the Selected Scope" and what opens from it
- **Source:** `apps/design-system/src/components/product/reports/`: `PackageReportList.tsx`, `ReportEvidenceCard.tsx`, `ReportPreviewDrawer.tsx`. Rules and note text: `src/data/report-registers.ts`
- **Font:** DM Sans. Type is written as size / line-height / weight.
- **Units:** px. Colors are Design System tokens; the hex is what each token resolves to today.

## What This Section Does

It answers one question for the admin: **if I generate the package for this scope now, which reports go in, which do not, and why?**

SAMA lists reports under its control considerations. ISO has no mapping, so this is a plain list.

**Must hold:** never name an Annex A control, or group or label the reports in a way that suggests a mapping.

## Layout

Top to bottom, in the main column:

| Part | Spec |
|---|---|
| Position | 32 below the Evidence Readiness card |
| Heading | "Reports and Their Package Status Within the Selected Scope", shown in uppercase by CSS. 12 / 16 / 600, tracking 0.72, `#44546F` |
| Info note | 12 below the heading |
| Report list | 12 below the note. Cards stacked in one column, 8 apart, full width |

## Info Note

| Part | Spec |
|---|---|
| Component | `InfoBanner`, tone `info`, layout `stacked` |
| Box | bg `#FAFCFF`, border 1 `#90CAF9`, radius 12, padding 14 16, gap 10 |
| Icon | `InfoOutlined` 18, `#0D47A1` |
| Text | 13 / 18 / 400, `#172B4D` |
| Copy | "These reports are not mapped to Annex A controls. Your auditor decides which controls each one supports, using your organization's copy of the standard." |

## Report Card

The same card as SAMA (`ReportEvidenceCard`), plus a status label. Build it once and use it on both pages.

| Part | Spec |
|---|---|
| Card | bg `#FFFFFF`, border 1 `#E1E4E8`, radius 8, padding 10 12. The card itself is not clickable and has no hover. |
| Row | Icon tile, text, status label, preview button. Gap 12, centered vertically |
| Icon tile | 28 × 28, radius 6, icon `DescriptionOutlined` 16. Included: bg `#FFF4EE`, icon `#EB5424`. Left out: bg `#F9FAFB`, icon `#44546F` |
| Name | 13 / 18 / 500, `#172B4D`. One line, cut with "…" when too long |
| Report ID | "Report ID: E01", 12 / 16 / 400, `#54637B`, tabular numbers, directly under the name |
| Preview button | 36 × 36, radius 8, icon `VisibilityOutlined` 18 `#44546F`. Tooltip "Preview Report", aria-label "Preview {report name}" |

### Status Label

Pill, padding 2 8, 12 / 16 / 500, border 1. **No dot.**

| Label | bg | Border | Text |
|---|---|---|---|
| **Included in Package** | `#F0FFF4` | `#68D391` | `#00695C` |
| **Left Out of Package** | `#FEF5F5` | `#FEB2B2` | `#C53030` |

### Note on a Left-Out Report

| Part | Spec |
|---|---|
| Component | `InfoBanner`, tone `warning`, 10 below the row, inside the card |
| Box | bg `#FFFDF6`, border 1 `#FFE794`, radius 8, padding 10 12, gap 10 |
| Icon | Warning triangle 18, `#856404` |
| Title | "This report has no data in this scope." 13 / 18 / 600, `#856404` |
| Suggestion | 4 below. 13 / 18 / 400, `#172B4D`. Text per report is in the next section |

## Card States

| State | When | Label | Card shows |
|---|---|---|---|
| **Has data** | At least one row in the scope | Included in Package | Name, Report ID, preview |
| **None found** | A report that looks for problems ran and found none | Included in Package | Adds "· None found in this scope" after the Report ID, in `#00695C`. Preview stays |
| **No data** | No rows in the scope, or the check was not running | Left Out of Package | Grey icon tile, no preview button, the yellow note |

### Why "None Found" Is Included

For an auditor, "we checked and found nothing" is evidence. Leaving the report out would look like the check never happened. It applies to three reports only: **SoD Breaches Report**, **Access Exceptions and Open Items**, and **Orphan and Dormant Accounts**.

The check must have been running. If no SoD policy is active, an empty SoD report is **No data**, not None found.

## Reports, Order and Copy

Always in this order (by Report ID), whatever their status. Left-out reports keep their place.

| ID | Report | Counts as in the scope when | Suggestion when left out |
|---|---|---|---|
| E01 | Identity and Account Inventory | The account existed by the end of the scope | You could try a scope by the end of which accounts existed. |
| E02 | Access Assignment Register | The entitlement was granted by the end of the scope | You could try a scope by the end of which entitlements were assigned. |
| E04 | Access Request and Approval | The request was submitted during the scope | You could try a scope in which access requests were raised. |
| E05 | Access Certification | The certification **closed** during the scope. One still running does not count | You could try a scope in which an access certification closed. |
| E06 | Role and Entitlement Governance | The role or entitlement existed by the end of the scope | You could try a scope by the end of which roles and entitlements existed. |
| E08 | SoD Breaches Report | The violation was open at any time during the scope | You could activate an SoD policy so that access is checked for conflicts. |
| E09 | Access Exceptions and Open Items | It was granted, due to end, or revoked during the scope | Never left out for being empty; shows None found |
| E10 | Access Change and Revocation | Access was granted or revoked during the scope | You could try a scope in which access was granted or revoked. |
| E11 | Access Revocation Timeline | The revocation was instructed during the scope | You could try a scope in which access was revoked. |
| E13 | Orphan and Dormant Accounts | The account existed by the end of the scope | Never left out for being empty; shows None found |

Suggestions are worded as suggestions ("You could…"), not instructions. They must be possible for a period that has already ended, so never "Close a certification in this period".

## Behavior

| Action | Result |
|---|---|
| Change the scope | Every label, note and preview updates. The readiness card above uses the same result: "9 of 10 Reports Included in the Package", with "9 Included" and "1 Left Out". The two must always agree. |
| Click the preview button | Opens the preview drawer |
| Click **See Why** in the Review and Generate Package popup | Closes the popup, then scrolls the first left-out card to the middle of the view. Scroll only after the popup has closed, because closing returns focus to its link and moves the page back up. |
| Generate Package | Only included reports go in. Generating stays allowed when some are left out. |

### Preview Drawer

| Part | Spec |
|---|---|
| Drawer | 960 wide, from the right |
| Header | Report name, then "Report ID: E04 · 6 rows in this scope" |
| Table | The report's own columns, first 4 rows **of the selected scope**, no pagination or search |
| More than 4 rows | Blue note: "Previewing 4 of 6 Rows in This Scope" / "The first 4 rows are shown so you can check the report's columns and data. You can open the full report to view the complete data." |
| None found | Empty state: "None Found" / "The check covered this scope and found nothing. A clean result is evidence, so the report stays in the package." |
| Footer | Close, and Open Report (opens a new tab) |

## For the Backend

1. Return one result per report for a scope: `data`, `noneFound` or `missing`, plus the row count. Labels, readiness and package contents must all read this one result.
2. "None found" needs proof that the check ran **during the scope**. The prototype only checks that an SoD policy is active today.
3. When a package is generated, save each report's result with it. Package Details must show what that package held, not what the current scope would give.
4. List the left-out reports and the reason inside the package, so the auditor sees the gap too.

## Accessibility

- The list is a `ul` with one `li` per report.
- The label text carries the status; color only supports it.
- The preview button names its report in its aria-label.
- The note has `role="note"`.

## Not Final in the Prototype

- **Loading:** labels appear as Included in Package for a moment before the data is read. In the product, show a skeleton until the result arrives.
- **Error:** no state is designed for a result that fails to load. Do not show Left Out of Package in that case, because the reason would be wrong.
- **Open Report:** it opens the report with that report's own default scope, so its row count can differ from the preview. The product should pass the selected scope.
- **Sample data:** for Last Quarter, 9 of 10 are included and Access Certification is left out. No report shows None found on a card for that scope, so check that state separately.
