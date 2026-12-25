'use client';

import * as React from 'react';
import { AssigneeDrawer } from './AssigneeDrawer';
import GroupAddOutlined from '@mui/icons-material/GroupAddOutlined';
import RestartAltOutlined from '@mui/icons-material/RestartAltOutlined';
import {
  Button,
  Checkbox,
  ChipPicker,
  SettingsRow,
  SettingsSection,
  SettingsStack,
  Tooltip,
  useToast,
  TextAction,
} from '@ds/components';
import {
  OPERATIONS,
  assignOperations,
  assigneeLabel,
  setOobReviewers,
  type AssigneeId,
  type FulfillmentOperation,
  type ProvisioningPolicy,
} from '@/data/fulfillment-policies';
import { OOB_CHANGE_TYPES } from '@/data/out-of-band';

/** The out-of-band reviewers row, beside the operation ids, in one selection. */
const OOB = 'oob';

/** What the picker is choosing for: one row, or every selected row at once. */
type Target = { kind: 'oob' } | { kind: 'operation'; operation: FulfillmentOperation } | { kind: 'bulk' };

/** The operations in their groups, in order: Accounts, Entitlements, Licenses. */
const GROUPS = Array.from(new Set(OPERATIONS.map((o) => o.group))).map((group) => ({
  group,
  operations: OPERATIONS.filter((o) => o.group === group),
}));

/** Every kind of change the review row covers, named as the Out-of-Band Changes list names them. */
const OOB_HINT = `The assignees chosen here get every out-of-band change an application detects, and accept or revert it. Covers: ${OOB_CHANGE_TYPES.map((t) => t.changeLabel).join(", ")}.`;

const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

/**
 * A Provisioning Policy's Configure tab, as cards like System Settings: who reviews changes made
 * outside IGA, then who completes each provisioning task done by hand. Edits are drafts until the
 * tab's one Save Changes; Reset puts them all back. Rows can be checked and given the same assignees at once.
 */
export function ProvisioningSettingsTab({
  policy,
  onChange,
}: {
  policy: ProvisioningPolicy;
  onChange: (p: ProvisioningPolicy) => void;
}) {
  const toast = useToast();

  const savedReviewers = React.useMemo(() => policy.oobReviewers ?? [], [policy]);
  const savedAssignments = React.useMemo(
    () => Object.fromEntries(OPERATIONS.map((o) => [o.id, policy.assignments[o.id] ?? []])) as Record<string, AssigneeId[]>,
    [policy],
  );
  const [reviewers, setReviewers] = React.useState<AssigneeId[]>(savedReviewers);
  const [assignments, setAssignments] = React.useState(savedAssignments);
  React.useEffect(() => setReviewers(savedReviewers), [savedReviewers]);
  React.useEffect(() => setAssignments(savedAssignments), [savedAssignments]);

  const oobDirty = !same(reviewers, savedReviewers);
  const tasksDirty = OPERATIONS.some((o) => !same(assignments[o.id], savedAssignments[o.id]));

  const [checked, setChecked] = React.useState<string[]>([]);
  const toggle = (id: string) => (on: boolean) =>
    setChecked((prev) => (on ? [...prev, id] : prev.filter((x) => x !== id)));
  /** The master checkbox: ticked when every row is, a dash when some are; picks or clears them all. */
  const boxFor = (ids: string[]) => {
    const n = ids.filter((id) => checked.includes(id)).length;
    return {
      checked: n === ids.length,
      indeterminate: n > 0 && n < ids.length,
      onChange: () =>
        setChecked((prev) =>
          n === ids.length ? prev.filter((x) => !ids.includes(x)) : Array.from(new Set([...prev, ...ids])),
        ),
    };
  };
  const ALL = [OOB, ...OPERATIONS.map((o) => o.id)];

  const [target, setTarget] = React.useState<Target | null>(null);
  // The drawer slides out after closing, so it keeps its last words until then.
  const [last, setLast] = React.useState<Target>({ kind: 'oob' });
  const open = (t: Target) => {
    setTarget(t);
    setLast(t);
  };

  const chips = (ids: AssigneeId[]) => ids.map((id) => ({ id, name: assigneeLabel(id) }));

  const checkedOps = OPERATIONS.filter((o) => checked.includes(o.id));
  const checkedValues = [
    ...(checked.includes(OOB) ? [reviewers] : []),
    ...checkedOps.map((o) => assignments[o.id]),
  ];
  // Every checked row already has the same people: start from them. Otherwise start empty.
  const bulkSelected = checkedValues.length && checkedValues.every((v) => same(v, checkedValues[0])) ? checkedValues[0] : [];

  const selected =
    last.kind === 'oob' ? reviewers : last.kind === 'operation' ? assignments[last.operation.id] : bulkSelected;

  const apply = (ids: string[]) => {
    if (last.kind === 'oob') setReviewers(ids);
    else if (last.kind === 'operation') setAssignments({ ...assignments, [last.operation.id]: ids });
    else {
      if (checked.includes(OOB)) setReviewers(ids);
      setAssignments({ ...assignments, ...Object.fromEntries(checkedOps.map((o) => [o.id, ids])) });
      setChecked([]);
    }
    setTarget(null);
  };

  const dirty = oobDirty || tasksDirty;
  // The Default Policy needs someone for everything.
  const incomplete =
    policy.isDefault && (reviewers.length === 0 || OPERATIONS.some((o) => assignments[o.id].length === 0));
  const reset = () => {
    setReviewers(savedReviewers);
    setAssignments(savedAssignments);
  };
  const save = () => {
    if (oobDirty) setOobReviewers(policy.id, reviewers);
    const next = assignOperations(policy.id, assignments);
    if (next) onChange(next);
    toast.success('Policy settings saved.');
  };

  const drawer =
    last.kind === 'oob'
      ? {
          title: 'Select Assignees for Verifying Out-of-Band Changes',
          subtitle: 'Everyone chosen receives each change made outside the product, and the first to accept or revert it closes it.',
          entitlementOwner: true,
        }
      : last.kind === 'operation'
        ? {
            title: `Select Assignees for ${last.operation.label}`,
            subtitle: 'Everyone chosen receives the task, and the first to complete it closes it.',
            entitlementOwner: last.operation.entitlementOwner,
          }
        : {
            title: 'Select Assignees',
            subtitle: `Replaces the assignees of the ${checked.length} selected ${checked.length === 1 ? 'change or task' : 'changes and tasks'}. You can still change any of them afterwards.`,
            // Only who can take every checked row: an entitlement owner has no account tasks.
            entitlementOwner: checkedOps.every((o) => o.entitlementOwner),
          };

  return (
    // `isolate`: the sticky bar's z-index stays inside this tab, so the sidebar's flyout menus
    // (on the same z-raised layer) still open above it.
    <div className="isolate flex w-full max-w-[900px] flex-col gap-10 pb-6">
      {/* Stays at the top while the rows scroll: the selection and Save are always in reach.
          -top-5 / -mt-5 / pt-5 cover the scroller's top padding, so rows never show above it. */}
      <div className="sticky -top-5 z-raised -mb-5 -mt-5 flex flex-wrap items-center gap-2 bg-surface pb-3 pt-5">
        <div className="mr-auto flex flex-wrap items-center gap-3">
          {checked.length ? (
            <>
              <Checkbox {...boxFor(ALL)} ariaLabel="Select all reviews and tasks" />
              {/* As on a table's selection strip: the count, then Select all N, or Clear all when full. */}
              <p className="text-body-sm" role="status">
                <span className="text-body-medium tabular-nums text-text-primary">{checked.length} selected</span>{' '}
                (
                <TextAction onClick={() => setChecked(checked.length === ALL.length ? [] : ALL)}>
                  {checked.length === ALL.length ? 'Clear all' : `Select all ${ALL.length}`}
                </TextAction>
                )
              </p>
              <Button
                variant="secondary"
                size="sm"
                startIcon={<GroupAddOutlined sx={{ fontSize: 18 }} />}
                onClick={() => open({ kind: 'bulk' })}
              >
                Assign Selected
              </Button>
            </>
          ) : (
            <Checkbox
              {...boxFor(ALL)}
              label={<span className="text-body-medium text-text-primary">Select All</span>}
            />
          )}
        </div>
        <Tooltip title="Reset">
          <span>
            <Button
              variant="tertiary"
              size="sm"
              iconOnly
              aria-label="Reset"
              disabled={!dirty}
              onClick={reset}
            >
              <RestartAltOutlined sx={{ fontSize: 18 }} />
            </Button>
          </span>
        </Tooltip>
        <Button size="sm" disabled={!dirty || incomplete} onClick={save}>
          Save Changes
        </Button>
      </div>

      <SettingsSection
        title="Out-of-Band Change Verification"
        info="A change made directly in the application, such as an account its admin created there. A reconciliation flags it, and it waits for an assignee to accept or revert it."
      >
        <SettingsStack>
          <SettingsRow
            surface="subtle"
            title="Out-of-Band Changes"
            description="Checks a change made directly in the application, then accepts or reverts it."
            hint={OOB_HINT}
            selection={{ checked: checked.includes(OOB), onChange: toggle(OOB), ariaLabel: 'Select Out-of-Band Changes' }}
          >
            <ChipPicker
              items={chips(reviewers)}
              addLabel="Assign"
              editLabel={`Out-of-Band Changes assigned to ${reviewers.map(assigneeLabel).join(', ')}. Edit.`}
              onClick={() => open({ kind: 'oob' })}
            />
          </SettingsRow>
        </SettingsStack>
      </SettingsSection>

      <SettingsSection
        title="Manual Task Fulfillment"
        info="Work in the application that is not automated, such as creating an account or assigning an entitlement. An assignee completes it in the application, then marks it done."
      >
        <div className="flex flex-col gap-6">
          {GROUPS.map(({ group, operations }) => (
            <div key={group}>
              <p className="mb-2 text-caption-strong uppercase tracking-wide text-text-tertiary">{group}</p>
              <SettingsStack>
                {operations.map((o) => {
                  const ids = assignments[o.id];
                  return (
                    <SettingsRow
                      key={o.id}
                      surface="subtle"
                      title={o.label}
                      description={o.description}
                      selection={{ checked: checked.includes(o.id), onChange: toggle(o.id), ariaLabel: `Select ${o.label}` }}
                    >
                      <ChipPicker
                        items={chips(ids)}
                        addLabel="Assign"
                        editLabel={`${o.label} assigned to ${ids.map(assigneeLabel).join(', ')}. Edit.`}
                        onClick={() => open({ kind: 'operation', operation: o })}
                      />
                    </SettingsRow>
                  );
                })}
              </SettingsStack>
            </div>
          ))}
        </div>
      </SettingsSection>

      <AssigneeDrawer
        open={target !== null}
        onClose={() => setTarget(null)}
        title={drawer.title}
        subtitle={drawer.subtitle}
        value={selected}
        entitlementOwner={drawer.entitlementOwner}
        confirmLabel={last.kind === 'bulk' ? 'Assign Selected' : 'Save'}
        onApply={apply}
      />
    </div>
  );
}
