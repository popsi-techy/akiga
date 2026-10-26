# ADR-0032: Card list-row names use the medium weight

- Status: Accepted. Amends the typography rule ("`-strong` is the default for dense rows") for one role.
- Date: 2026-10-26

## Context

The typography system gives each body size three roles: regular (400), `-medium` (500) and
`-strong` (600). Until now, emphasis in dense rows defaulted to `-strong`. On the admin dashboard
the list cards (Upcoming Deadlines, High-Risk SoD Policies, High-Risk User Identities) set every
row's name in 600 next to a 600 card title. Four or five bold names stacked in a card read as a
wall of headings, and the card title stopped leading. The owner asked for the names in medium.
The DS `DestinationList` already set its row titles in `body-medium`, so the product was split.

## Decision

1. **Card list rows** use the `-medium` role of their size for the row's name: `body-medium`
   (14px) or `body-sm-medium` (13px). A card list row is a row inside a card, usually with a
   leading Avatar or IconTile, the name, and a caption line under it.
2. **Card list rows sit 4px in** from the card's hairlines (`px-1`), so a leading Avatar or
   IconTile never touches the divider's end, as in the application Overview's Recent Activity.
3. **Table cells are unchanged.** Emphasis inside a DataTable cell stays `body-sm-strong`.
   A table is scanned by column, and the name column carries the row.
4. **Headings are unchanged**: card titles, section headings and empty-state titles keep their roles.
5. As before, weight is never set with a `font-*` utility. Pick the role; `npm run check:type` gates it.

## Consequences

- Updated: the admin dashboard lists and Quick Actions, the application Overview's Recent
  Activity and attention rows, and the All Identities Orphan Accounts card. Card list rows now
  match `DestinationList`.
- New or touched card lists follow the rule. Tooltip cards (AccountTip, IdentityTip) and canvas
  nodes are not list rows and are not affected.
