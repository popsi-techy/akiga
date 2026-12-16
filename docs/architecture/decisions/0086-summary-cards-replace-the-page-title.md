# ADR-0086: Summary cards replace the page title

- **Status:** Accepted
- **Date:** 2026-12-15
- **Deciders:** Product / Design System
- **Tags:** layout, page-header, list-page

## Context

Provisioning Tasks opened with its title and a one-line description, then four summary cards
(Pending, Failed, Waiting on Prerequisite, Blocked). The breadcrumb already named the page, and
the cards said what it holds, so the title band was a third statement of the same thing pushing
the table down. The owner asked for it gone wherever summary cards open a page.

## Decision

1. **A page that opens with summary cards (`StatTile`s) hides its title band.** The breadcrumb
   names the page; the cards describe it.
2. Both page shells support it with the same prop: `DirectoryListPage hideTitle` (already used by
   System Settings catalogs) and `DetailShell hideTitle`.
3. The title stays as a screen-reader `h1`, so the page keeps its heading.
4. A summary that is not cards (an import banner, tabs) keeps the title.

Applied to Provisioning Tasks, the SoD Breaches report, Access Certification and Identity
Correlation.

## Consequences

- Pages with cards start on content, one band higher.
- The page's description is no longer shown on those pages; keep the cards' labels self-explanatory.
