'use client';

import * as React from 'react';
import { StatusChip } from '@ds/components';
import type { ObjectSyncRun } from '@/data/reconciliation';

/**
 * How a sync started, as a chip with no dot (a type, not a lifecycle status — ADR-0022): Auto
 * in blue, Manual in grey. Both stay off green / amber / red, which the status beside it uses
 * for the outcome.
 *
 * Wherever a last sync is stated it reads in one order — date and time, sync type, status — so
 * the band, the Overview card, the resource table and the applications list all say it alike.
 */
export function SyncTypeChip({ trigger }: { trigger: ObjectSyncRun['trigger'] }) {
  return trigger === 'manual' ? (
    <StatusChip intent="neutral" dot={false} label="Manual" />
  ) : (
    <StatusChip intent="info" dot={false} label="Auto" />
  );
}

export default SyncTypeChip;
