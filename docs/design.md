# Design Rules

How every screen looks, behaves and reads. Numbers such as ADR-0056 point to the reason in [decisions.md](decisions.md).
Component choices are in [components.md](components.md). When a rule is worth keeping for good, it belongs here, once.

The feel is **calm, compact and precise**, like Linear: white and grey, one orange thing, small marks of color where
status lives.

## 1. Start From an Approved Screen

Pick the page type, open its screen and match its layout, spacing and order. Paths are under `/iga`.

| Page type | Use it for | Copy this screen | What matters most |
|---|---|---|---|
| **List** | Finding and comparing records | `directory/applications` | The table |
| **Detail** | One record, with tabs | `directory/user-identities/[id]` | What is true about this record now |
| **Settings** | Named settings with a control each | `configurations/mfa` | The rows |
| **Form** | Creating or editing, in a drawer | Add drawer on `emergency` | The next field |
| **Dashboard** | What needs me today | `dashboard` | The work waiting, before totals |
| **Review and decide** | Approve, revoke or accept risk | One case: `reviewer/sod-resolution-v3/[id]`. Many rows: `reviewer/access-certification/[id]` | The decision and its proof: what access, since when, last used, risk |
| **Builder** | Arranging steps on a canvas | `automation/approval-policies/[id]/builder` | The canvas |

- **One thing leads each screen.** Everything else is quieter. If the header, filters and table all shout, cut.
- **Drawer** for looking at or editing one thing without losing the list. **Modal** for a confirmation or a very short
  form. **Page** for rich detail, builders and long flows.
- **A new page** gets its menu entry in `registries/product/navigation.json`, its data functions in `src/data`, and on a
  detail page its name in the breadcrumb with `useSetBreadcrumbs`.
- No more than three levels deep: menu, list, detail. Related records go in tabs, not down the page.
- Lists and builders fill the height and scroll inside. Only dashboards and long detail tabs scroll the page.

## 2. Every Screen

1. **Lead with what the person must do next.**
2. **Show risk, reason and effect where the decision is made**, before the button. A person's name and end date are not
   enough to decide on. If a fact is missing for one row, say "Not available".
   If it is missing for all of them, leave the column out and tell the owner.
3. **Say why access exists:** directly, through a role, through a group.
4. **Support many items.** Any inbox has select all, bulk actions and a result per item.
5. **Show only the actions this person can take now.** If they would expect one, show it disabled with the reason.
6. **Handle every state:**
   - *Loading*: skeletons in the shape of the content. A spinner only inside a button.
   - *Empty*: three kinds. Nothing yet: explain and offer the first action. Nothing left to do: say so, it is good news.
     Nothing matches: offer Clear Filters (`DirectoryListPage` does it). Use `EmptyState`.
   - *Error*: what failed, why, and how to fix or retry, without losing what was typed.
   - *Success*: a short toast, and the record itself changes.
   - *Partly loaded*: show what arrived and name what did not.

## 3. Space and Shape

A gap inside a group is always smaller than the gap around it (ADR-0050). Everything sits on a 4px grid.

| Between | Gap |
|---|---|
| Label and field | 6px |
| Field and its help or error | 4px |
| Items in a list, chips in a group | 8px |
| Fields in a form; sections in a drawer or modal | 16px |
| Page header and content | 20px |
| Cards and blocks on a page | 24px |

- **Drawer and Modal bodies space their own children** (ADR-0052). Add no gap yourself.
- **Headings** (ADR-0053): page title `text-h2` on lists, `text-h3` on detail pages; page section `text-h5` with 12px
  below; drawer or card section `text-body-sm-strong` with 8px below; group label `text-overline` with 8px below.
- **Group by space first, a thin line second, a card third.** A border belongs around rows or tiles, not around a section
  (ADR-0054). Never a card inside a card.
- **Corners** (ADR-0051): controls 8, cards 12, modals and frames 16. A shape inside another is outer minus padding.
- **Controls** in one area share one size. `sm` (36px) is the default.
- **Shadow** means floating: menus, drawers, modals, dragged things, and content under a pinned header (ADR-0096).
- **Long text** cuts off with an ellipsis. Descriptions stop at two lines. The item at the end of a row never gets
  pushed out.
- Label-and-control rows are always `SettingsRow` (ADR-0055). It stacks by itself when narrow.

## 4. Type

One `text-*` class is the whole style. To emphasize, use its `-strong` or `-medium` partner, never a weight class.
At most three levels in one region. Counts, scores and money use `tabular-nums`. Body text is 14px, table cells and dense
details 13px, second lines 12px.

## 5. Color

- **Orange** is for the one main action and for selection. Hover is neutral grey, not orange.
- **Blue** is for text-only actions and links (`TextAction`, `CardLink`).
- **Red, amber and green** appear only in a status chip, an error, or a notice that asks for action. Never tint a card.
- **Everything else is grey**: types, categories, counts.
- **Risk levels** are fixed: Low blue, Medium yellow, High orange, Critical red. Draw them with `RiskScoreChip` or
  `SeverityChip`. Low is never green, because a low score is not an all-clear.
- A dot in a chip means a live status such as Active or Draft. Types, scores and yes-or-no facts have no dot (ADR-0022).

## 6. Tables

- The first column names the record, starts with a letter avatar and opens it. The rest of the row is not a link
  (ADR-0037, 0077). A real product logo is better than a letter.
- Every column has a heading. The last one is "Actions" (ADR-0079).
- Type is its own column (ADR-0040). A person's name with their email is `IdentityCell` (ADR-0073).
- Records that need different columns get their own tabs. No "Not Applicable" cells (ADR-0092).
- The footer always shows (ADR-0078). Selecting rows uses the table's own bar (ADR-0075).
- Search and filter sit above the table. Filters open in a drawer from `FilterButton` (ADR-0068).

## 7. Cards, Drawers and Fields

- A page that opens with summary cards has no title; the breadcrumb names it (ADR-0086).
- A card's way out is "Show All (n)" for a list and an arrow for a chart (ADR-0031). Card header icons are filled grey.
- A person's avatar is round, a thing's is square, and neither has an outline (ADR-0061, 0090).
- A drawer or modal title names the job: "Extend Access". Its subtitle explains it in one sentence (ADR-0088). Every modal
  header leads with an icon, logo or avatar (ADR-0085).
- One group of fields needs no section heading (ADR-0093).
- The name of anything being created is required, and the button stays disabled until it is filled (ADR-0074). Sign-in and
  forgot-password buttons stay active and show the errors instead.
- Picking a template makes a draft. A button that says so makes it live (ADR-0094).
- Copying shows the same tick and message everywhere: `CopyButton` (ADR-0065).
- A grey info icon explains on hover. A blue one opens something (ADR-0048).

## 8. Words

- **Titles, buttons, tabs, columns and labels use Title Case. Sentences use sentence case** (ADR-0028).
- Titles are the professional noun: "Application Ownership", not "Who looks after each app" (ADR-0023).
- Buttons start with a verb and name the thing when it matters: "Revoke Access", never "OK" or "Yes".
- Short plain sentences. American English. No contractions, no exclamation marks, no "please note".
- Descriptions say what the block is for, never repeat its data (ADR-0047). Notes suggest, they do not command.
- Placeholders: verb, what to enter, a real example. "Search by name or email e.g. priya.sharma@acme.com" (ADR-0024).
- Counts go in brackets in the heading: "Owners (3)" (ADR-0069).
- Dates go through `lib/datetime`: "Jul 19, 2026 · 10:15 AM" (ADR-0066).
- Never "IGA" or "console" in the product. Say "the product" in a sentence, and "miniOrange" where a name is needed. Say "Manually", not "by hand".
- Before a risky action, say what will happen: "3 people lose access immediately. This is recorded."

## 9. This, Not That

Real corrections from the owner. Most design mistakes here are one of these.

| Not that | This |
|---|---|
| A grey "+2" pill for hidden items | "+2 more" as blue link text that shows them |
| "Choose a scope to continue" | "Reports appear here once a scope is chosen" |
| Vague labels such as "In Package" and "Not in Package" | "Included in Package" and "Left Out of Package", with the reason |
| Every excluded item listed on the page | A short note and a link to where they are |
| Two different subjects in one card | A card each. But a setting that belongs to a card goes inside it |
| Cards stacked one under another in a wide page | Side by side, like the dashboard |
| The main button inside a card or an empty corner | In the page header, on the right |
| Orange outlines or orange fill on hover | Grey hover; orange only for selected and the main action |
| Outlined icons in card headers, filled ones in rows | Filled in card headers, outlined in rows |
| An avatar for a type of thing | An icon. Avatars are for a named person or record |
| A long dropdown where the choice gets lost | Search, chosen items first, a clear Reset |
| Opening a second drawer on top of the first | One drawer with scroll |
| A new version of a card that already exists elsewhere | The same component |
| Explaining a rule in a paragraph on the page | An info icon beside the label |
| Fields nobody can edit drawn like fields | Plain label and value |

## 10. Copying a Screenshot

Say the regions, what leads, and what is first, second and last in each row before building. Keep the layout and the
order of information. Replace every color, font, corner, shadow and icon with ours. Take ideas from other products, never
their look. If the reference breaks a rule here, follow the rule and say which one.

## 11. Before Showing It

1. Squint. Is there one focal point and one orange action?
2. Is it the page type it should be, next to the approved screen?
3. Any box that space could replace? Any repeated component drawn differently?
4. The longest name, zero rows, 200 rows, 768px wide.
5. Keyboard: can you reach and see every control? Never rely on color alone.
6. Motion only shows cause: 120ms hover, 200ms reveal, 300ms drawer. Nothing moves on page load.
