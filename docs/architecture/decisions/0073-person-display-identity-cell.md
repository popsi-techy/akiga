# ADR-0073: A name shown with its email is an IdentityCell

- Status: Accepted.
- Date: 2026-12-14
- Records a convention already in force (ADR-0059).

## Context

A notification block read "Sent To: Sofia Rossi · sofia.rossi@acme.com": two facts squeezed into
one string.

## Decision

- A person shown with their email renders DS `IdentityCell`: round avatar, name, email on the line
  under it. This applies in table cells, InfoRow values (with `valueWrap`), drawers, hover cards and summaries.
- When only the name is needed, show the name alone. Never join name and email in one line.

## Consequences

- One way to show a person everywhere.

## Alternatives Considered

- *"Name · email"*: hard to scan, truncates the part that identifies them.
