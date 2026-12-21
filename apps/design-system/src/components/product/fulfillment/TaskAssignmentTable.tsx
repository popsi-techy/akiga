'use client';

import * as React from 'react';
import AssignmentIndOutlined from '@mui/icons-material/AssignmentIndOutlined';
import GroupAddOutlined from '@mui/icons-material/GroupAddOutlined';
import RestartAltOutlined from '@mui/icons-material/RestartAltOutlined';
import SwapHorizOutlined from '@mui/icons-material/SwapHorizOutlined';
import { Button, ChipPicker, DataTable, TableSelectDrawer, type Column } from '@ds/components';
import {
  DEFAULT_POLICY_ID,
  OPERATIONS,
  assigneeLabel,
  assigneeOptions,
  fulfillmentPolicies,
  type Assignments,
  type FulfillmentOperation,
} from '@/data/fulfillment-policies';

/** The selection drawer: for one operation, or for the ticked ones, adding to or replacing who they have. */
interface Edit {
  mode: 'one' | 'add' | 'replace';
  operations: FulfillmentOperation[];
  selectedIds: string[];
}

const COPY = {
  one: { title: 'Assign Task', verb: 'Apply' },
  add: { title: 'Add Assignees', verb: 'Add' },
  replace: { title: 'Replace Assignees', verb: 'Replace' },
};

/**
 * Who does each kind of task, for a policy or for one application. A row per operation; select rows
 * to change several at once. A row with nobody names who the Default Policy gives the task to, so a
 * blank is never a mystery.
 */
export function TaskAssignmentTable({
  assignments,
  isDefault = false,
  fillHeight = false,
  onAssign,
}: {
  assignments: Assignments;
  /** On the Default Policy itself, so there is nothing to fall back to. */
  isDefault?: boolean;
  /** Fills its container, with the footer pinned. The container needs a definite height. */
  fillHeight?: boolean;
  /** The operations that change, each with everyone it now has. */
  onAssign: (changes: Assignments) => void;
}) {
  const [selected, setSelected] = React.useState<string[]>([]);
  const [edit, setEdit] = React.useState<Edit | null>(null);
  // The drawer slides out after closing, so it keeps its last words until then.
  const [last, setLast] = React.useState<Edit>({ mode: 'one', operations: [], selectedIds: [] });
  const fallback = fulfillmentPolicies.get(DEFAULT_POLICY_ID)?.assignments ?? {};

  const open = (e: Edit) => {
    setEdit(e);
    setLast(e);
  };
  const ticked = OPERATIONS.filter((o) => selected.includes(o.id));
  const openBulk = (mode: 'add' | 'replace') => open({ mode, operations: ticked, selectedIds: [] });

  const apply = (ids: string[]) => {
    const changes = Object.fromEntries(
      last.operations.map((o) => [o.id, last.mode === 'add' ? [...new Set([...(assignments[o.id] ?? []), ...ids])] : ids]),
    );
    onAssign(changes);
    setEdit(null);
    if (last.mode !== 'one') setSelected([]);
  };

  const { mode, operations } = last;
  // Offered only when every operation chosen can have one.
  const entitlementOwner = operations.length > 0 && operations.every((o) => o.entitlementOwner);
  const someEntitlementOwner = !entitlementOwner && operations.some((o) => o.entitlementOwner);
  const onDefault = isDefault ? 0 : operations.filter((o) => !assignments[o.id]?.length).length;
  const scope = operations.length === 1 ? operations[0].label : `${operations.length} operations`;
  const subtitle = [
    mode === 'one'
      ? `Everyone chosen for ${scope} receives the task, and the first to complete it closes it.`
      : mode === 'add'
        ? `Added to ${scope}, keeping everyone assigned there.`
        : `Replaces everyone assigned to ${scope} now.`,
    // Anyone of its own takes an operation off the Default Policy, so "add" is not an addition there.
    mode === 'add' && onDefault > 0
      ? `${onDefault === operations.length ? (onDefault === 1 ? 'It uses' : 'They use') : `${onDefault} of them ${onDefault === 1 ? 'uses' : 'use'}`} the Default Policy now and will go only to the assignees you add.`
      : '',
    someEntitlementOwner ? 'Entitlement Owner is not listed because some of these tasks have none.' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const columns: Column<FulfillmentOperation>[] = [
    {
      id: 'operation',
      header: 'Operation',
      wrap: true,
      sortable: true,
      value: (o) => o.label,
      render: (o) => <span className="text-body-sm-medium text-text-primary">{o.label}</span>,
    },
    {
      id: 'type',
      header: 'Resource Type',
      sortable: true,
      width: 124,
      value: (o) => o.group,
      render: (o) => <span className="text-text-secondary">{o.group}</span>,
    },
    {
      id: 'assigned',
      header: 'Assigned To',
      width: 464,
      render: (o) => {
        const ids = assignments[o.id] ?? [];
        const items = ids.map((id) => ({ id, name: assigneeLabel(id) }));
        const inherited = (fallback[o.id] ?? []).map(assigneeLabel).join(', ');
        return (
          <span className="flex min-w-0 items-center gap-3">
            <span className="shrink-0">
              <ChipPicker
                items={items}
                addLabel="Assign"
                editLabel={`${o.label} assigned to ${items.map((i) => i.name).join(', ')}. Edit.`}
                onClick={() => open({ mode: 'one', operations: [o], selectedIds: ids })}
              />
            </span>
            {items.length === 0 ? (
              <span className="min-w-0 truncate text-caption text-text-secondary" title={`Default Policy: ${inherited}`}>
                Default Policy: {inherited}
              </span>
            ) : null}
          </span>
        );
      },
    },
  ];

  return (
    <>
      <DataTable<FulfillmentOperation>
        layout="fixed"
        fillHeight={fillHeight}
        // All operations on one page, so the header checkbox ticks every one.
        defaultRowsPerPage={25}
        columns={columns}
        rows={OPERATIONS}
        selectable
        selectedIds={selected}
        onSelectionChange={setSelected}
        selectionToolbar={
          <>
            <Button variant="tertiary" size="sm" startIcon={<GroupAddOutlined sx={{ fontSize: 18 }} />} onClick={() => openBulk('add')}>
              Add Assignees
            </Button>
            <Button variant="tertiary" size="sm" startIcon={<SwapHorizOutlined sx={{ fontSize: 18 }} />} onClick={() => openBulk('replace')}>
              Replace Assignees
            </Button>
            {isDefault ? null : (
              <Button
                variant="tertiary"
                size="sm"
                startIcon={<RestartAltOutlined sx={{ fontSize: 18 }} />}
                disabled={!ticked.some((o) => assignments[o.id]?.length)}
                onClick={() => {
                  onAssign(Object.fromEntries(ticked.map((o) => [o.id, []])));
                  setSelected([]);
                }}
              >
                Use Default Policy
              </Button>
            )}
          </>
        }
      />

      <TableSelectDrawer
        open={edit !== null}
        onClose={() => setEdit(null)}
        title={COPY[mode].title}
        subtitle={subtitle}
        icon={<AssignmentIndOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
        nameHeader="Assignee"
        entity="assignee"
        confirmLabel={COPY[mode].verb}
        rows={assigneeOptions(entitlementOwner).map((a) => ({
          id: a.value,
          name: a.label,
          description: a.description,
          data: { type: a.group },
        }))}
        extraColumns={[{ id: 'type', header: 'Resource Type', width: 160 }]}
        selectedIds={last.selectedIds}
        // The Default Policy needs someone for every operation.
        allowEmpty={mode === 'one' && !isDefault && last.selectedIds.length > 0}
        emptyConfirmLabel="Use Default Policy"
        onApply={apply}
        showRisk={false}
      />
    </>
  );
}
