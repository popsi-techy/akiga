# ADR-0049: NoteCell — a written note inside a table row

- Status: Accepted.
- Date: 2026-12-10

## Context

The out-of-band change drawer needs a justification per attribute, decided row by row in a table.
A text field in every row turns the table into a form: rows grow tall, columns squeeze, and the
eye reads a wall of empty boxes instead of the changes.

## Decision

Add `NoteCell` to the Design System. In a table cell it is one line:

- Empty: a link-blue "Add <Label>" with a note icon (danger red when a required note is missing).
- Filled: the note itself, clamped to two lines, with an edit pencil on hover.
- Click opens a popover anchored to the cell with a TextArea and Save / Cancel (Ctrl/⌘+Enter
  saves). The table never reflows.

Writing the same note for many rows is the table's job, not the cell's: tick rows and use an
"Add Justification" action in the selection strip, which applies one note to every ticked row.

## Consequences

- The out-of-band Changed Attributes table uses NoteCell for its Justification column, with
  Accept, Revert and Add Justification in the selection strip.
- Any table that needs a per-row reason (review decisions, exceptions) reuses NoteCell.
