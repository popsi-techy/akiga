'use client';

import * as React from 'react';
import { supportsOutOfBand } from '@/data/out-of-band';
import { ApprovalPolicySetting } from './ApprovalPolicySetting';
import { DetectChangesSetting } from './DetectChangesSetting';
import { ProvisioningPolicySetting } from './ProvisioningPolicySetting';

/**
 * Every policy that governs an application (PDR-0006), in the order a change meets them: who
 * approves access, who verifies changes made outside IGA, and who completes the manual work. The last
 * two are one Provisioning Policy, shown on a card each. An application
 * chooses only which out-of-band changes are detected (PDR-0022); the rest comes from policies.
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
  const [version, reread] = React.useReducer((n: number) => n + 1, 0);
  return (
    // Separate cards, not a joined SettingsStack: each policy is set on its own.
    <div className="flex w-full max-w-3xl flex-col gap-4 pb-6">
      <ApprovalPolicySetting applicationId={applicationId} />
      {connected && supportsOutOfBand(applicationId) ? (
        <ProvisioningPolicySetting
          key={`oob-${version}`}
          applicationId={applicationId}
          scope="oob"
          onChanged={reread}
          nested={<DetectChangesSetting applicationId={applicationId} applicationName={applicationName} />}
        />
      ) : null}
      <ProvisioningPolicySetting key={`tasks-${version}`} applicationId={applicationId} scope="tasks" onChanged={reread} />
    </div>
  );
}
