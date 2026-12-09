# ADR-0046: EntityTitle for headings that name records

- Status: Accepted.
- Date: 2026-12-09

## Context

Modal and drawer headings that name a record were written as a single run at the heading's
weight: "Entitlement Graph: Salesforce System Administrator". Every word had the same weight, so
the reader had to parse the whole line to find the parts that change from record to record. A
first attempt separated the parts with a middot and a slash; it read as a file path, not a title.

The SoD resolution header already had a better answer: "**Finance Payments Policy** – Violated by
**Alex Kim**". The names keep the heading's weight; the joining words drop to regular weight in
the secondary ink.

## Decision

1. **`EntityTitle`** joins the Design System. `parts` is the heading as a phrase, in order: a
   string is joining text, rendered at regular weight (`font-normal`, the permitted de-emphasis
   inside a stronger parent) in `text-secondary`; `{ name }` is a record, rendered at the heading's
   weight in `text-primary`. Parts are joined with spaces. No slashes, dots or colons.
2. It takes its size from the surrounding heading, so it goes inside a Modal or Drawer `title`.
3. **Product-wide rule:** a modal, drawer or page heading that names a record uses `EntityTitle`,
   written as a phrase ("Entitlement Graph of System Administrator in Salesforce"). A heading that
   names no record ("Assign Entitlements") stays a plain title.

## Consequences

- The Entitlement Graph modal reads "Entitlement Graph of **System Administrator** in **Salesforce**".
- The SoD resolution header can move to `EntityTitle` when next touched; other record-named
  headings follow as they are touched.
