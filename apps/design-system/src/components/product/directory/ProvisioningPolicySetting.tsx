'use client';

import * as React from 'react';
import { PolicyTip } from '@/components/product/policies/PolicyTip';
import { useRouter } from 'next/navigation';
import AddIcon from '@mui/icons-material/Add';
import { Button, ChipPicker, SettingsRow, TableSelectDrawer, useToast } from '@ds/components';
import { PROVISIONING_KIND } from '@/components/product/fulfillment/provisioningKind';
import {
  DEFAULT_POLICY_ID,
  coveredApplicationIds,
  fulfillmentPolicies,
} from '@/data/fulfillment-policies';
import { followProvisioningPolicy } from '@/data/out-of-band';

/** What each card is about. Both show the same policy: one policy covers both. */
const SCOPE = {
  oob: { title: 'Out-of-Band Changes', description: 'Who verifies changes made directly in the application.', info: 'A change made directly in the application, such as an account its admin created there. A reconciliation flags it, and it waits for an assignee to accept or revert it.', other: 'fulfillment tasks' },
  tasks: { title: 'Fulfillment Tasks', description: 'Who completes work in the application that is not automated, such as creating an account.', info: 'Work in the application that is not automated, such as creating an account or assigning an entitlement. An assignee completes it in the application, then marks it done.', other: 'out-of-band changes' },
} as const;

/**
 * Which Provisioning Policy this application follows, shown on one card for out-of-band changes and
 * one for fulfillment tasks. One policy covers both, so changing it on either card changes both. Only
 * policies set who does the work. Without one the application follows the Default
 * Policy.
 */
export function ProvisioningPolicySetting({
  applicationId,
  scope,
  nested,
  onChanged,
}: {
  applicationId: string;
  scope: keyof typeof SCOPE;
  /** The card's white sub-card, for a setting that belongs to it (Detect Changes). */
  nested?: React.ReactNode;
  /** Both cards read the same policy, so the other one rereads too. */
  onChanged?: () => void;
}) {
  const copy = SCOPE[scope];
  const toast = useToast();
  const router = useRouter();
  const [, reread] = React.useReducer((n: number) => n + 1, 0);
  const [pickerOpen, setPickerOpen] = React.useState(false);

  const policy = fulfillmentPolicies.policyOf(applicationId) ?? fulfillmentPolicies.get(DEFAULT_POLICY_ID);
  // Only an active policy takes effect. The attached one stays listed whatever its status.
  const policies = pickerOpen
    ? fulfillmentPolicies.list().filter((p) => p.status === 'active' || p.id === policy?.id)
    : [];

  return (
    <>
      <SettingsRow
        surface="subtle"
        title={copy.title}
        description={copy.description}
        hint={copy.info}
        nested={nested}
        note={
          policy && policy.status !== 'active'
            ? `This policy is not active, so this application ${PROVISIONING_KIND.fallback.singular}.`
            : undefined
        }
      >
        <ChipPicker
          items={policy ? [{ id: policy.id, name: policy.name }] : []}
          addLabel="Assign Policy"
          editLabel={`Provisioning policy: ${policy?.name ?? 'None'}. Edit.`}
          onClick={() => setPickerOpen(true)}
        />
      </SettingsRow>

      <TableSelectDrawer
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Provisioning Policies"
        subtitle={`Choose the policy this application follows. It also sets ${copy.other}.`}
        icon={<PROVISIONING_KIND.Icon sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
        nameHeader="Policy"
        descriptionHeader="Description"
        entity="provisioning policy"
        entityPlural="provisioning policies"
        selectionMode="single"
        showRisk={false}
        nameAdornment={(r) => {
          const p = policies.find((x) => x.id === r.id);
          return p ? (
            <PolicyTip policy={p} kindName={PROVISIONING_KIND.name} href={`${PROVISIONING_KIND.href}/${p.id}`} applicationCount={coveredApplicationIds(p).length} />
          ) : null;
        }}
        rows={policies.map((p) => ({
          id: p.id,
          name: p.name,
          description: p.description || '—',
        }))}
        selectedIds={policy ? [policy.id] : []}
        onApply={(ids) => {
          const next = ids[0];
          if (!next || next === policy?.id) return;
          followProvisioningPolicy(applicationId, next);
          reread();
          onChanged?.();
          toast.success(`This application now follows “${fulfillmentPolicies.get(next)?.name}”.`);
        }}
        emptyTitle="No Active Provisioning Policies"
        emptyIcon={<PROVISIONING_KIND.Icon />}
        emptyMessage="Create a policy and activate it to attach it here."
        emptyAction={
          <Button size="sm" startIcon={<AddIcon sx={{ fontSize: 18 }} />} onClick={() => router.push(PROVISIONING_KIND.href)}>
            Go to Provisioning Policies
          </Button>
        }
        confirmLabel="Assign Policy"
      />
    </>
  );
}
