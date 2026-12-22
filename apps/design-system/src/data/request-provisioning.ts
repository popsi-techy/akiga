/**
 * How an approved access-request item reaches the application: the provisioning task it creates,
 * automated through the connector or manual for a fulfiller, and when it finished.
 *
 * Prototype: the end-user request store has no provisioning engine, so the task is derived from the
 * application (connector on or off) and the fulfillment assignees, with a reference and timing taken
 * from the item's id, stable across reloads.
 */
import { applicationRowById } from '@/data/directory';
import { assigneeLabel, resolveAssignees } from '@/data/fulfillment-policies';
import type { AccessRequestItem, AccessRequestType } from '@/data/access-request-types';
import { seedOf } from '@/lib/seed';

export interface ItemProvisioning {
  mode: 'Automated' | 'Manual';
  /** The task's reference, e.g. PT-48213. */
  reference: string;
  /** Who the manual task goes to. */
  assignee?: string;
  /** When the access reached the application: after the approval, by the connector or by hand. */
  doneAt: string;
}

export function itemProvisioning(
  requestId: string,
  type: AccessRequestType,
  item: AccessRequestItem,
  approvedAt: string,
): ItemProvisioning {
  const seed = seedOf(`${requestId}:${item.entitlementId || item.entitlementName}`);
  const automated = applicationRowById(item.applicationId)?.externalProvisioning === 'enabled';
  const operation = type === 'application' ? 'account-create' : 'entitlement-assign';
  const assignees = automated ? [] : resolveAssignees(item.applicationId, operation);
  // A connector call lands in a minute or two; a person gets to it within the working day.
  const delayMs = automated ? (1 + (seed % 3)) * 60_000 : (2 + (seed % 5)) * 3_600_000;
  return {
    mode: automated ? 'Automated' : 'Manual',
    reference: `PT-${10000 + (seed % 90000)}`,
    assignee: assignees.length ? assignees.map(assigneeLabel).join(' or ') : undefined,
    doneAt: new Date(new Date(approvedAt).getTime() + delayMs).toISOString(),
  };
}
