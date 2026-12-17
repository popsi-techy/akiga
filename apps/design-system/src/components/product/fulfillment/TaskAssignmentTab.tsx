'use client';

import * as React from 'react';
import { useToast } from '@ds/components';
import { assignOperations, type Assignments, type FulfillmentPolicy } from '@/data/fulfillment-policies';
import { TaskAssignmentTable } from './TaskAssignmentTable';

/** A policy's task assignments. Saves as it changes, like the assignments of a birthright policy. */
export function TaskAssignmentTab({
  policy,
  onChange,
}: {
  policy: FulfillmentPolicy;
  onChange: (p: FulfillmentPolicy) => void;
}) {
  const toast = useToast();

  const assign = (changes: Assignments) => {
    const next = assignOperations(policy.id, changes);
    if (next) onChange(next);
    // One row shows its own change; several are worth a word.
    const to = Object.values(changes);
    if (to.length > 1) {
      toast.success(to.every((t) => t.length === 0) ? `${to.length} operations now use the Default Policy.` : `${to.length} operations updated.`);
    }
  };

  return (
    <div className="h-full min-h-0">
      <TaskAssignmentTable assignments={policy.assignments} isDefault={policy.isDefault} onAssign={assign} fillHeight />
    </div>
  );
}
