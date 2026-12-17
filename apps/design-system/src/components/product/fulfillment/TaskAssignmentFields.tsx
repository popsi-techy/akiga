'use client';

import * as React from 'react';
import AssignmentIndOutlined from '@mui/icons-material/AssignmentIndOutlined';
import {
  Button,
  Modal,
  MultiSelect,
  SettingsRow,
  SettingsSection,
  SettingsStack,
} from '@ds/components';
import {
  DEFAULT_POLICY_ID,
  OPERATIONS,
  OPERATION_GROUPS,
  assigneeLabel,
  assigneeOptions,
  fulfillmentPolicies,
  type AssigneeId,
  type Assignments,
  type OperationId,
} from '@/data/fulfillment-policies';

/**
 * Who does each kind of task, for a policy or for one application. One field per operation: an empty
 * field names who the Default Policy gives the task to, so a blank is never a mystery.
 */
export function TaskAssignmentFields({
  assignments,
  isDefault = false,
  onAssign,
}: {
  assignments: Assignments;
  /** On the Default Policy itself, so there is nothing to fall back to. */
  isDefault?: boolean;
  onAssign: (operations: OperationId[], assignees: AssigneeId[]) => void;
}) {
  const [allOpen, setAllOpen] = React.useState(false);
  const [all, setAll] = React.useState<AssigneeId[]>([]);
  const fallback = fulfillmentPolicies.get(DEFAULT_POLICY_ID)?.assignments ?? {};

  const closeAll = () => setAllOpen(false);
  const applyAll = () => {
    onAssign(
      OPERATIONS.map((o) => o.id),
      all,
    );
    closeAll();
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 max-w-xl flex-1 text-body-sm text-text-secondary">
          Everyone chosen for an operation receives the task, and the first to complete it closes it.
          {isDefault
            ? ' Every operation needs someone here.'
            : ' An operation left empty uses the Default Policy.'}
        </p>
        <Button
          variant="secondary"
          onClick={() => {
            setAll([]);
            setAllOpen(true);
          }}
        >
          Assign All Operations
        </Button>
      </div>

      {OPERATION_GROUPS.map((group, i) => (
        <SettingsSection key={group} title={group} divided={i > 0}>
          <SettingsStack>
            {OPERATIONS.filter((o) => o.group === group).map((op) => (
              <SettingsRow key={op.id} surface="subtle" title={op.label}>
                <div className="w-[360px] max-w-full">
                  <MultiSelect
                    ariaLabel={`${op.label} assigned to`}
                    options={assigneeOptions(op)}
                    value={assignments[op.id] ?? []}
                    onChange={(ids) => onAssign([op.id], ids)}
                    emptyLabel={`Default Policy: ${(fallback[op.id] ?? []).map(assigneeLabel).join(', ')}`}
                  />
                </div>
              </SettingsRow>
            ))}
          </SettingsStack>
        </SettingsSection>
      ))}

      <Modal
        open={allOpen}
        onClose={closeAll}
        title="Assign All Operations"
        subtitle={`Give all ${OPERATIONS.length} operations to the same people, replacing who they have now.`}
        icon={<AssignmentIndOutlined />}
        footer={
          <>
            <Button variant="secondary" onClick={closeAll}>
              Cancel
            </Button>
            <Button onClick={applyAll} disabled={isDefault && all.length === 0}>
              {all.length === 0 && !isDefault ? 'Use Default Policy' : 'Assign'}
            </Button>
          </>
        }
      >
        <MultiSelect
          label="Assigned To"
          options={assigneeOptions()}
          value={all}
          onChange={setAll}
          emptyLabel={isDefault ? 'Select who does the work' : 'Default Policy'}
          helperText="Entitlement Owner is set per operation, because only some entitlement tasks have one."
        />
      </Modal>
    </>
  );
}
