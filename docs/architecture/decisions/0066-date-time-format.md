# ADR-0066: Dates and times use one format from lib/datetime

- Status: Accepted.
- Date: 2026-12-14
- Records a convention already in force (ADR-0059).

## Context

The product had six date formatters with five formats. Two read local time, which mismatched server
and client render. "Aug 9, 2026, 2:25 AM" used two commas for different jobs.

## Decision

- House format: month first, 12-hour, date and time joined by a middot: `Mar 4, 2026 · 10:15 AM`.
- Always `formatDate` / `formatDateTime` from `@/lib/datetime` (UTC on purpose). Never write another formatter.
- Times inside a governance report print the tenant's zone: `Oct 5, 2026 · 2:30 PM IST`, via
  `formatDateTimeInZone`, with the tenant zone read after mount. 12-hour everywhere.
- In a meta line of labelled facts, clauses are separated by an en dash, because the middot binds a
  date to its time: `Started Aug 26, 2026 · 8:05 AM – Finished Aug 27, 2026 · 9:10 AM`.

## Consequences

- No hydration mismatch from local time; one place to change the format.

## Alternatives Considered

- *24-hour clock*: tried in reports and rejected.
