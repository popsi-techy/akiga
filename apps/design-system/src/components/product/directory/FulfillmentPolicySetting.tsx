'use client';

import * as React from 'react';
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined';
import { Button, ChipPicker, Drawer, useToast } from '@ds/components';
import { PROVISIONING_KIND } from '@/components/product/fulfillment/provisioningKind';
import { TaskAssignmentTable } from '@/components/product/fulfillment/TaskAssignmentTable';
import {
  DEFAULT_POLICY_ID,
  OPERATIONS,
  assignedCount,
  assigneeLabel,
  customAssignments,
  customizeFulfillment,
  customizeOob,
  followOobPolicy,
  fulfillmentPolicies,
  oobCustomAssignments,
  oobPolicyOf,
  saveCustomAssignments,
  saveOobCustomAssignments,
  type Assignments,
} from '@/data/fulfillment-policies';
import { followProvisioningPolicy } from '@/data/out-of-band';
import { PolicyChoiceSetting } from './PolicyChoiceSetting';

/** What each card is about. Both pick a Provisioning Policy or custom assignments, set the same way. */
const SCOPE = {
  tasks: {
    title: 'Fulfillment',
    description: 'Who completes manual provisioning tasks.',
    subtitle: 'Choose who completes each manual task.',
    none: 'Nothing assigned yet, so every task uses the Default Policy.',
  },
  oob: {
    title: 'Out-of-Band Changes',
    description: 'Who verifies changes made outside IGA.',
    subtitle: 'Choose who reviews each kind of change made outside IGA.',
    none: 'Nothing assigned yet, so every change uses the Default Policy.',
  },
} as const;

/**
 * Who handles this application's provisioning tasks, or its changes made outside IGA: a Provisioning
 * Policy, or custom assignments. The two are chosen separately, one card each.
 */
export function FulfillmentPolicySetting({ applicationId, scope = 'tasks' }: { applicationId: string; scope?: keyof typeof SCOPE }) {
  const copy = SCOPE[scope];
  const oob = scope === 'oob';
  const toast = useToast();
  const [, reread] = React.useReducer((n: number) => n + 1, 0);
  const [draft, setDraft] = React.useState<Assignments | null>(null);

  const custom = oob ? oobCustomAssignments(applicationId) : customAssignments(applicationId);
  const policy = custom
    ? null
    : oob
      ? oobPolicyOf(applicationId)
      : (fulfillmentPolicies.policyOf(applicationId) ?? fulfillmentPolicies.get(DEFAULT_POLICY_ID));
  const assigned = assignedCount({ assignments: custom ?? {} });
  const assignees = [...new Set(Object.values(custom ?? {}).flat())].map((id) => ({ id, name: assigneeLabel(id) }));

  const save = () => {
    if (!draft) return;
    (oob ? saveOobCustomAssignments : saveCustomAssignments)(applicationId, draft);
    setDraft(null);
    toast.success('Task assignment saved.');
  };

  return (
    <>
      <PolicyChoiceSetting
        kind={PROVISIONING_KIND}
        title={copy.title}
        description={copy.description}
        policy={policy}
        custom={{
          summary:
            assigned === 0
              ? copy.none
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
          (oob ? customizeOob : customizeFulfillment)(applicationId);
          reread();
        }}
        onAttach={(id) => {
          (oob ? followOobPolicy : followProvisioningPolicy)(applicationId, id);
          reread();
        }}
      />

      <Drawer
        open={draft !== null}
        onClose={() => setDraft(null)}
        width={960}
        icon={<AssignmentOutlined />}
        title={copy.title}
        subtitle={copy.subtitle}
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
        {/* The table fills the drawer and scrolls inside it, its header and footer kept in view. */}
        <div className="flex min-h-0 flex-1 flex-col">
          <TaskAssignmentTable
            assignments={draft ?? {}}
            onAssign={(changes) => setDraft((d) => ({ ...d, ...changes }))}
            fillHeight
          />
        </div>
      </Drawer>
    </>
  );
}
