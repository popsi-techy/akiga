import type { StatusIntent } from '@ds/components';
import type { IdentityStatus } from '@/data/seed';
import { accessExpired, type UserIdentityRow } from '@/data/directory';

/** How identity status is labelled — list, detail, and peeks share this. */
export const IDENTITY_STATUS: Record<IdentityStatus, { label: string; intent: StatusIntent }> = {
  active: { label: 'Active', intent: 'success' },
  inactive: { label: 'Inactive', intent: 'neutral' },
  'leaver-pending': { label: 'Leaver Pending', intent: 'warning' },
  terminated: { label: 'Terminated', intent: 'danger' },
  'pending-sponsor': { label: 'No Sponsor Assigned', intent: 'warning' },
  'pending-approval': { label: 'Pending Approval', intent: 'warning' },
  suspended: { label: 'Suspended', intent: 'neutral' },
};

/**
 * Whether access is currently live — a different axis from identity status.
 * Pending onboardings have no access; rejected or ended access is revoked;
 * suspend pauses it without closing the identity.
 */
export function accessStatusOf(status: IdentityStatus): { label: string; intent: StatusIntent } {
  switch (status) {
    case 'active':
      return { label: 'Active', intent: 'success' };
    case 'suspended':
      return { label: 'Suspended', intent: 'neutral' };
    case 'terminated':
    case 'inactive':
      return { label: 'Revoked', intent: 'danger' };
    default:
      return { label: 'No Access', intent: 'neutral' };
  }
}

/**
 * The one status an external identity carries, on the list and the detail page alike: its
 * identity status, except that an end date in the past overrides an active one. Access that
 * has run out is Expired, whatever the account says.
 */
export function externalStatus(row: UserIdentityRow): { label: string; intent: StatusIntent } {
  if (row.status === 'active' && accessExpired(row)) return { label: 'Expired', intent: 'danger' };
  return IDENTITY_STATUS[row.status];
}
