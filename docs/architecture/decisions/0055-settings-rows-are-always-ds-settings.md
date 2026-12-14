# ADR-0055: A label-and-control row is always the DS Settings row

- Status: Accepted.
- Date: 2026-12-14
- Extends: the settings-row wrap rule (stack only when the label would get less than 200px).

## Context

Seven files hand-build a copy of `SettingsRow`, and no two match: different padding, title weight
and border. Nine more files place a `Switch` with no row at all. The out-of-band detection drawer
uses the right rows, but titles and spaces its sections by hand, so it reads top-to-bottom where
the rest of the settings screens read left-to-right.

## Decision

- Any row that pairs a label (and optional description) with a control (Switch, Select, Button,
  ChipPicker) is a DS `SettingsRow`, or a `SettingsNested` / `SettingsNestedRow` /
  `SettingsSubOption` for dependent options.
- The label is on the left and the control on the right. The row stacks only when the label would
  get less than 200px (existing rule).
- Groups of rows are titled with `SettingsSection` on a page, or `Section` (ADR-0052) in a drawer.
  They are never titled with a local heading.
- No hand-built `flex justify-between` label/switch rows in product code.

## Consequences

- Phase 5 migrates the seven hand-built rows and the nine bare-`Switch` files:
  - `AddUserIdentityDrawer`, `ImportIdentitiesCsvModal`, `ScheduleDrawer`, `ProvisioningFailureModal`;
  - `CustomAttributeFields`, `LifecycleOpConfig`, `ReportConfigFields`;
  - the Automation config panels, `WizardSteps`, `ConnectionEventDrawer`, `SchedulesScreen`.
- `OutOfBandEventDrawer` replaces its local `section()` and `gap-6` / `-mt-4` with `Section` and
  the body stack.
- `check:layout` flags a `Switch` outside a Settings row (with an allow-list for inline table
  toggles).

## Alternatives considered

- **Allow a lightweight inline toggle row.** It is the same thing as `SettingsRow` without the
  grey well, so it is better as a `SettingsRow` variant if it is ever needed.
