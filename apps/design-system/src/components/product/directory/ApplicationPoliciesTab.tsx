'use client';

import * as React from 'react';
import { supportsOutOfBand } from '@/data/out-of-band';
import { ApprovalPolicySetting } from './ApprovalPolicySetting';
import { FulfillmentPolicySetting } from './FulfillmentPolicySetting';
import { OutOfBandPolicySetting } from './OutOfBandPolicySetting';

/**
 * Every policy that governs an application (PDR-0006), in the order a change meets them: who
 * approves access, what happens to changes made outside IGA, and who completes the manual work.
 */
export function ApplicationPoliciesTab({
  applicationId,
  applicationName,
  connected,
  onChanged,
}: {
  applicationId: string;
  applicationName: string;
  /** Without a connector nothing is synced, so there are no out-of-band changes to find. */
  connected: boolean;
  onChanged?: () => void;
}) {
  return (
    // Separate cards, not a joined SettingsStack: each policy is set on its own.
    <div className="flex w-full max-w-3xl flex-col gap-4 pb-6">
      <ApprovalPolicySetting applicationId={applicationId} />
      {connected && supportsOutOfBand(applicationId) ? (
        <OutOfBandPolicySetting applicationId={applicationId} applicationName={applicationName} onChanged={onChanged} />
      ) : null}
      <FulfillmentPolicySetting applicationId={applicationId} />
    </div>
  );
}
