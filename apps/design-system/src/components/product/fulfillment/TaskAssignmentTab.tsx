'use client';

import * as React from 'react';
import { SettingsPage, useToast } from '@ds/components';
import { assignOperations, type AssigneeId, type FulfillmentPolicy, type OperationId } from '@/data/fulfillment-policies';
import { TaskAssignmentFields } from './TaskAssignmentFields';

/** A policy's task assignments. Saves as it changes, like the assignments of a birthright policy. */
export function TaskAssignmentTab({
  policy,
  onChange,
}: {
  policy: FulfillmentPolicy;
  onChange: (p: FulfillmentPolicy) => void;
}) {
  const toast = useToast();

  const assign = (operations: OperationId[], assignees: AssigneeId[]) => {
    if (policy.isDefault && assignees.length === 0) {
      toast.error('The Default Policy needs someone for every operation.');
      return;
    }
    const next = assignOperations(policy.id, operations, assignees);
    if (next) onChange(next);
    if (operations.length > 1) {
      toast.success(assignees.length ? 'All operations assigned.' : 'All operations now use the Default Policy.');
    }
  };

  return (
    <SettingsPage>
      <TaskAssignmentFields assignments={policy.assignments} isDefault={policy.isDefault} onAssign={assign} />
    </SettingsPage>
  );
}
