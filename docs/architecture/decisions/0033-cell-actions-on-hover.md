# ADR-0033: Actions on a value column appear on hover — CellActions

- Status: Accepted
- Date: 2026-10-30

## Context

Some table columns hold a value you can change in place: an app account's User Identity, a
workforce user identity's Manager, an external identity's Sponsor. Each drew its own icon
buttons (a pencil, later a pencil and an unlink) on every row, always visible. Down a
column of twenty rows that is twenty pencils: the column reads as a row of icons, and the
names it exists to show lose to them. Each cell also styled its buttons by hand.

## Decision

1. A value column's actions use the Design System `CellActions`: the value, then one or two
   icon buttons with a tooltip, **shown only while the row is hovered or one of its controls
   has keyboard focus**. Touch screens have no hover, so there they are always shown.
2. The buttons keep their space while hidden, so the value never shifts or re-truncates when
   the pointer arrives.
3. Prefer the direct action over an edit detour. A linked user identity offers **Unlink**
   only: unlink, then the empty cell offers Link. A pencil is for a value that cannot be
   empty (a manager, a sponsor), where Change is the only action.
4. A destructive action (`tone: 'danger'`) is neutral at rest and turns red on its own hover,
   as in `RowActions`. It still confirms before it acts.
5. The empty state is not `CellActions`: Assign Manager, Add Sponsor and Link stay visible,
   because an empty value needs the prompt on sight. They are `TextAction` (ADR-0034).
6. Actions on the row as a whole stay in the Actions column (`RowActions`, the ⋮ menu).

## Consequences

- `CellActions` is added to the Design System and to `registries/components.json`.
- The App Accounts User Identity column, the Workforce Manager column and the External
  Identities Sponsor column use it. The App Accounts cell drops its pencil for Unlink.
- Detail pages (InfoRow values) are not tables and keep their visible controls.
