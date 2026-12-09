# ADR-0047: A panel's description says what the panel is for, never its data

- Status: Accepted.
- Date: 2026-12-09
- Extends: ADR-0023 (professional titles and descriptions).

## Context

The Linked Entitlements drawer used its description line for a data summary: "3 inherited · 1 High".
Counts and risk tallies under a title read as a second, competing heading, change from record to
record, and leave the reader without the one thing the line is for: what this panel shows and why
they would use it.

## Decision

The description (subtitle) of a drawer, modal, tab or page states, in one short third-person
sentence, what the surface is for. It never carries data: no counts, tallies, statuses, dates or
risk summaries. Those belong in the content (a column, a chip, a stat), and a count belongs in the
title's brackets (ADR heading-count rule).

- Do: "Entitlements that holders of Super Admin inherit through its links."
- Do not: "3 inherited · 1 High", "Updated Mar 4, 2026", "12 pending".

## Consequences

- The Linked Entitlements drawer (Entitlements V2 and V3) states its purpose.
- Other surfaces whose description carries data move to a purpose sentence when next touched.
