'use client';

import { OobChangesQueue } from '@/components/product/out-of-band/OobChangesQueue';
import { listWorkItems } from '@/data/reviewer-queue';

/**
 * A reviewer's Work Items: the decisions waiting on them that are not access requests. Today that is
 * out-of-band changes; other kinds can join the same queue without a new page.
 */
export default function WorkItemsPage() {
  return (
    <OobChangesQueue
      title="Out-of-Band Changes"
      lead="Verify changes made directly in applications that are assigned to you or your team. Claim a team change to work on it."
      noun="Changes"
      pendingMessage="Changes waiting for your decision appear here."
      completedMessage="Changes you have accepted or reverted appear here."
      load={listWorkItems}
      showIgaRecord={false}
      claims
    />
  );
}
