---
"@akiga/design-system": minor
---

DataTable nests rows under a row: `getChildRows`, with `expandedIds` / `defaultExpandedIds` /
`onExpandedChange` and `expandLabel`.

An expanded row shows its nested rows in the same columns, so they line up under it, with the
first cell indented one step and the rows on the subtle fill. A full-width caption above them and
footer under them carry what they are and a way to the rest. A chevron column leads the table
whenever `getChildRows` is set; a row that returns null gets no chevron.

The table does not page or sort nested rows. A parent with a thousand children is the caller's to
cut short, with the rest one action away, because a thousand rows inline is not a list anyone reads.

First used by an app account's Entitlements V2 tab, where each assigned entitlement opens onto what
holders of it inherit. That tab was a hand-built HTML table; it now gets the DataTable header,
sorting, row links and paging.
