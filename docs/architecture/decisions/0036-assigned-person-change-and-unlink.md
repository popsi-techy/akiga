# ADR-0036: An assigned person offers Change and Unlink

- Status: Accepted
- Date: 2026-11-24
- Amends: ADR-0033, point 3

## Context

ADR-0033 offered only a pencil (Change) on a person assigned in a value cell, such as a Manager
or a Sponsor. The reasoning was that these values could not be empty. In practice they can be:
a manager leaves, or an assignment was wrong and nobody replaces it yet. The only way to clear
one was to pick somebody else, which records a false assignment.

## Decision

1. **Two actions.** A person assigned to a record in a value cell (Manager, Sponsor, Reviewer)
   offers two `CellActions`, in this order:
   - **Change**: pencil, neutral. Opens the same picker as the empty state.
   - **Unlink**: link-off icon, `tone: 'danger'`. Removes the assignment.
2. **Unlink confirms first.** A `Dialog` with `tone="danger"`, titled "Unlink <Role>?". It says
   what stops working while the cell is empty, for example: "Requests and access reviews that
   route to a manager will have no one to go to."
3. **After an unlink**, the cell shows its empty-state `TextAction` (Assign Manager, Add
   Sponsor), so the next step is visible.
4. **The linked user identity on an app account** gets the same two actions (owner, 2026-11-24):
   Change opens the Link User Identity drawer ("Change User Identity"), and Unlink returns the
   account to an orphan.
5. **Detail pages** (InfoRow values) use the same two actions as the table cell.

## Consequences

- **Rolled out:** the Manager cell on the Internal Identities list and the Manager row on a
  user identity page now offer Change and Unlink.
- **Still to follow:** the External Identities Sponsor cell and the SoD Reviewer cell. They need
  an unassign action in their stores.
- **Storage:** clearing a manager uses the existing "explicitly unassigned" override (an empty
  string). No schema change.
