# ADR-0082: CSV imports are reviewed on one central list, not per page

- Status: Accepted.
- Date: 2026-12-14
- Records a convention already in force (ADR-0059).

## Context

Imports start from many pages (internal identities, technical roles, business roles), so a history
on each page would fragment the reviewer's work.

## Decision

- One Imports page at `/iga/imports` lists every import, whatever page started it.
- No sidebar entry and not in System Settings: it is a list of jobs to review, not configuration.
- Each importing page uses `useImportEntry(source)`: its import types in the menu, then
  "View Imports" opening `?from=<source>` (pre-filtered, breadcrumb from that page), plus an
  open-imports banner. Pending reviews also raise "Import Awaiting Review" notifications.

## Consequences

- A new importing page registers a source in `IMPORT_SOURCES` (`data/import-jobs.ts`).

## Alternatives Considered

- *A sidebar item*: rejected; it is not a destination people browse.
