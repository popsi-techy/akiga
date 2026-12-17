'use client';

import * as React from 'react';
import { ChipPicker, Dialog, Switch, useToast } from '@ds/components';
import { OOB_KIND } from '@/components/product/out-of-band/oobKind';
import { listConnectionEvents } from '@/data/connection-events';
import {
  OOB_CHANGE_TYPES,
  getOobSettings,
  oobPendingToAutoApprove,
  oobReviewOn,
  setOobReview,
} from '@/data/out-of-band';
import { oobPolicies } from '@/data/out-of-band-policies';
import { OutOfBandEventDrawer, oobApprovalSummary } from './OutOfBandEventDrawer';
import { PolicyChoiceSetting } from './PolicyChoiceSetting';
import { SyncTypeChip } from './SyncTypeChip';

/**
 * Whether a change found in the application that IGA did not make becomes a review task. The switch
 * comes first; which changes, and who reviews them, is then a policy's or the application's own.
 */
export function OutOfBandPolicySetting({
  applicationId,
  applicationName,
  onChanged,
}: {
  applicationId: string;
  applicationName: string;
  onChanged?: () => void;
}) {
  const toast = useToast();
  const [, reread] = React.useReducer((n: number) => n + 1, 0);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  /** How many pending changes turning review off would accept; null while not asking. */
  const [confirmOff, setConfirmOff] = React.useState<number | null>(null);

  const changed = () => {
    reread();
    onChanged?.();
  };

  const settings = getOobSettings(applicationId);
  const reviewing = oobReviewOn(applicationId);
  const reviewed = OOB_CHANGE_TYPES.filter((t) => settings.detection.detect[t.id]).map((t) => ({ id: t.id, name: t.changeLabel }));
  const fetching = listConnectionEvents(applicationId).some(
    (e) => e.enabled && (e.kind === 'accounts-fetch' || e.kind === 'entitlements-fetch'),
  );

  const turn = (on: boolean) => {
    setOobReview(applicationId, on);
    changed();
    toast.success(on ? 'Out-of-band changes are now reviewed.' : 'Out-of-band changes are now accepted automatically.');
  };

  return (
    <>
      <PolicyChoiceSetting
        kind={OOB_KIND}
        title="Out-of-Band Detection"
        description={
          reviewing
            ? 'A change made directly in the application becomes a task for a reviewer to accept or revert.'
            : 'Changes made directly in the application are accepted automatically, with no task.'
        }
        note={fetching ? undefined : 'Changes are found on sync. Turn on a fetch connection in Configure first.'}
        policy={oobPolicies.policyOf(applicationId)}
        toggle={{
          on: reviewing,
          control: (
            <>
              <SyncTypeChip trigger={reviewing ? 'manual' : 'auto'} />
              {/* Off accepts pending changes too, so it confirms first. */}
              <Switch
                checked={reviewing}
                onChange={(_, on) =>
                  on
                    ? turn(true)
                    : setConfirmOff(oobPendingToAutoApprove(applicationId, { policy: 'auto', detect: settings.detection.detect }).length)
                }
                inputProps={{ 'aria-label': 'Review out-of-band changes' }}
              />
            </>
          ),
        }}
        custom={{
          summary: oobApprovalSummary(applicationId),
          control: (
            <ChipPicker
              items={reviewed}
              addLabel="Select Tasks"
              editLabel={`Tasks that need review: ${reviewed.map((t) => t.name).join(', ')}. Edit.`}
              onClick={() => setDrawerOpen(true)}
            />
          ),
        }}
        onCustom={() => {
          const policy = oobPolicies.policyOf(applicationId);
          if (policy) oobPolicies.removeApplication(policy.id, applicationId);
          changed();
        }}
        onAttach={(id) => {
          OOB_KIND.store.addApplications(id, [applicationId]);
          changed();
        }}
      />

      <OutOfBandEventDrawer
        open={drawerOpen}
        applicationId={applicationId}
        applicationName={applicationName}
        onClose={() => setDrawerOpen(false)}
        onSaved={changed}
      />
      <Dialog
        open={confirmOff !== null}
        onClose={() => setConfirmOff(null)}
        title="Stop Reviewing Out-of-Band Changes?"
        confirmLabel="Stop Reviewing"
        onConfirm={() => {
          turn(false);
          setConfirmOff(null);
        }}
      >
        {`Changes made directly in the application will be accepted without review. `}
        {confirmOff ? `${confirmOff} pending ${confirmOff === 1 ? 'change is' : 'changes are'} accepted too. ` : ''}
        The policy or custom settings are kept for when you turn review back on.
      </Dialog>
    </>
  );
}
