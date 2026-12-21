'use client';

import { StatusChip, type StatusIntent } from '@ds/components';
import type { EndUserRequestStatus } from '@/data/access-request-types';

export const END_USER_STATUS_META: Record<EndUserRequestStatus, { label: string; intent: StatusIntent }> = {
  draft: { label: 'Draft', intent: 'warning' },
  pending: { label: 'Pending', intent: 'warning' },
  completed: { label: 'Completed', intent: 'success' },
  partial: { label: 'Partially Completed', intent: 'warning' },
  expired: { label: 'Expired', intent: 'neutral' },
  rejected: { label: 'Rejected', intent: 'danger' },
};

/**
 * The end-user status as a chip. For a partially-failed request the chip reports the
 * concrete, actionable fact — "{n} of {p} failed", in danger red — rather than a vague
 * "Partially completed": it names how many items need resubmitting while the "of {p}"
 * keeps the context that the rest went through. Pass `failedCount`/`total` to get it;
 * without them it falls back to the static label.
 */
export function EndUserRequestStatusChip({
  status,
  failedCount,
  total,
}: {
  status: EndUserRequestStatus;
  failedCount?: number;
  total?: number;
}) {
  if (status === 'partial' && failedCount != null && total != null && failedCount > 0) {
    return <StatusChip intent="danger" label={`${failedCount} of ${total} failed`} />;
  }
  const m = END_USER_STATUS_META[status];
  return <StatusChip intent={m.intent} label={m.label} />;
}
