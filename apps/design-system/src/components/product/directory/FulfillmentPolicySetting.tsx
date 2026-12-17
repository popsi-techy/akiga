'use client';

import * as React from 'react';
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined';
import { Button, ChipPicker, Drawer, useToast } from '@ds/components';
import { FULFILLMENT_KIND } from '@/components/product/fulfillment/fulfillmentKind';
import { TaskAssignmentFields } from '@/components/product/fulfillment/TaskAssignmentFields';
import {
  DEFAULT_POLICY_ID,
  OPERATIONS,
  assignedCount,
  assigneeLabel,
  customAssignments,
  customizeFulfillment,
  followFulfillmentPolicy,
  fulfillmentPolicies,
  saveCustomAssignments,
  type Assignments,
} from '@/data/fulfillment-policies';
import { PolicyChoiceSetting } from './PolicyChoiceSetting';

/** Who completes this application's manual provisioning tasks: its own assignments, or a policy's. */
export function FulfillmentPolicySetting({ applicationId }: { applicationId: string }) {
  const toast = useToast();
  const [, reread] = React.useReducer((n: number) => n + 1, 0);
  const [draft, setDraft] = React.useState<Assignments | null>(null);

  const custom = customAssignments(applicationId);
  const policy = custom ? null : (fulfillmentPolicies.policyOf(applicationId) ?? fulfillmentPolicies.get(DEFAULT_POLICY_ID));
  const assigned = assignedCount({ assignments: custom ?? {} });
  const assignees = [...new Set(Object.values(custom ?? {}).flat())].map((id) => ({ id, name: assigneeLabel(id) }));

  const save = () => {
    if (!draft) return;
    saveCustomAssignments(applicationId, draft);
    setDraft(null);
    toast.success('Task assignment saved.');
  };

  return (
    <>
      <PolicyChoiceSetting
        kind={FULFILLMENT_KIND}
        title="Fulfillment"
        description="Who completes manual provisioning tasks."
        policy={policy}
        custom={{
          summary:
            assigned === 0
              ? 'Nothing assigned yet, so every task uses the Default Policy.'
              : assigned === OPERATIONS.length
                ? 'Every operation is assigned.'
                : `${assigned} of ${OPERATIONS.length} operations assigned; the rest use the Default Policy.`,
          control: (
            <ChipPicker
              items={assignees}
              addLabel="Assign Tasks"
              editLabel={assigned ? `Tasks assigned to ${assignees.map((a) => a.name).join(', ')}. Edit.` : 'Assign Tasks'}
              onClick={() => setDraft(custom ?? {})}
            />
          ),
        }}
        onCustom={() => {
          customizeFulfillment(applicationId);
          reread();
        }}
        onAttach={(id) => {
          followFulfillmentPolicy(applicationId, id);
          reread();
        }}
      />

      <Drawer
        open={draft !== null}
        onClose={() => setDraft(null)}
        width={840}
        icon={<AssignmentOutlined />}
        title="Task Assignment"
        subtitle="Choose who completes each manual task."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDraft(null)}>
              Cancel
            </Button>
            <Button onClick={save} disabled={JSON.stringify(draft) === JSON.stringify(custom)}>
              Save
            </Button>
          </div>
        }
      >
        <TaskAssignmentFields
          assignments={draft ?? {}}
          onAssign={(operations, to) =>
            setDraft((d) => ({ ...d, ...Object.fromEntries(operations.map((o) => [o, [...to]])) }))
          }
        />
      </Drawer>
    </>
  );
}
