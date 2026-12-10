# ADR-0048: A grey ⓘ explains on hover; a link-blue ⓘ opens on click

- Status: Accepted.
- Date: 2026-12-10
- Extends: ADR-0031 (CardLink), the link-colour rule (text-only controls are `text.link`).

## Context

The ⓘ icon was doing two jobs in one look. Beside a name it showed a tooltip on hover; beside a
sync delta ("0 +0 −0") or a "Retained by Role" row it opened a drawer on click. Both were grey, so
a reader could not tell from the icon whether clicking it would do anything.

## Decision

The colour of an inline ⓘ says what it does:

- **Grey (`icon.subtle`) — hover only.** It reveals details in a tooltip (e.g. `ItemInfoTip`,
  `ApplicationTip`, identity tips). Clicking does nothing more. Cursor `help`.
- **Link blue (`text.link`) — click to open.** It opens a drawer, modal or panel (e.g. the
  sync delta's View Changes, Campaign Outcome's Retained by Role). It may carry a tooltip naming
  what it opens, but the click is the point. Cursor `pointer`, a hover wash.

An ⓘ with text beside it that opens something is a `TextAction` ("View Details"), already blue.

Out of scope: the icon-only `ViewDetailsButton` in a table's Actions column. It sits among the
row's other action icons, all grey at rest, where the column itself says "these are actions".

## Consequences

- The sync delta's View Changes ⓘ (`SyncDelta`) is now link blue.
- Campaign Outcome's Retained by Role ⓘ was already moved to link blue.
- New inline ⓘ icons pick their colour by this rule; existing ones move when next touched.
