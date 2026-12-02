# ADR-0042: NoticeList, a status note that lists what it is about

- Status: Accepted
- Date: 2026-12-02

## Context

An access review shows, next to the decision, the other paths that grant the same access (a technical
role, a business role) and when each ends, because Reject removes the access only when no other path
still grants it. A first cut put these paths in a Card above the decision; the owner asked for a note
above the decision, with what Reject does shown under the options once Reject is chosen. `InfoBanner`
holds one sentence and no list, so neither fit.

## Decision

Add **`NoticeList`** to the Design System: a status note (tone `info` or `warning`, on the tone's
`wash` with its border) with a title in the tone's ink, a short list of items as white rows (icon,
label, neutral type chip, a right-aligned fact; `muted` greys a row that no longer applies), and a
footer that says what follows. It sits inside a form, next to the choice it informs.

`collapsible` makes it progressive: one line (icon, title, a short `summary` such as "1 Active ·
1 Ended", a chevron) that opens to the rows. The `neutral` tone (grey, like the panels around it) is
for that kind of context; `info` and `warning` stay for notes that must be read. A `lead` sits
above the title, always visible and ruled off: the one fact the rows are "also" about.

## Consequences

- The User Manager review shows, above the decision panel, one neutral `NoticeList`: the path under
  review and its Valid Until as the lead, and the other paths closed below it
  (`GrantNotice`); what Reject will do appears under the decision options only once Reject is chosen
  (`RejectEffect`, an InfoBanner). The header chip shows the direct assignment's own Valid Until date.
- A long list still belongs in a DataTable, and a one-line note in an InfoBanner.
