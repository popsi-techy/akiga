# ADR-0078: Every DataTable shows its footer, however few rows

- Status: Accepted.
- Date: 2026-12-14
- Records a convention already in force (ADR-0059).

## Context

Short tables hid the footer (`paginated={false}`), so tables ended differently and some never
stated their row count.

## Decision

- Every DataTable keeps its footer (rows-per-page and the "1–2 of 2" range). Do not pass `paginated={false}`.
- Only exception: ReportPreviewDrawer, which shows a slice of a larger result.

## Consequences

- Written into the DataTable `paginated` prop doc; the seven product opt-outs were removed.

## Alternatives Considered

- *Hide when short*: inconsistent endings and no count.
