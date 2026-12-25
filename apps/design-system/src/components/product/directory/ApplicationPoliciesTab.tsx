'use client';

import * as React from 'react';
import { supportsOutOfBand } from '@/data/out-of-band';
import { ApprovalPolicySetting } from './ApprovalPolicySetting';
import { ProvisioningPolicySetting } from './ProvisioningPolicySetting';

/**
 * Every policy that governs an application (PDR-0006), in the order a change meets them: who
 * approves access, who verifies changes made outside IGA, and who completes the manual work. The last
 * two each follow a Provisioning Policy, the same one or different ones (PDR-0023). Which out-of-band
 * changes are detected is set in Manage Connections (PDR-0022).
 */
export function ApplicationPoliciesTab({
  applicationId,
  connected,
  onChanged,
}: {
  applicationId: string;
  /** Without a connector nothing is synced, so there are no out-of-band changes to find. */
  connected: boolean;
  onChanged?: () => void;
}) {
  return (
    // Separate cards, not a joined SettingsStack: each policy is set on its own.
    <div className="flex w-full max-w-3xl flex-col gap-4 pb-6">
      <ApprovalPolicySetting applicationId={applicationId} />
      {connected && supportsOutOfBand(applicationId) ? (
        <ProvisioningPolicySetting applicationId={applicationId} scope="oob" />
      ) : null}
      <ProvisioningPolicySetting applicationId={applicationId} scope="tasks" />
    </div>
  );
}
