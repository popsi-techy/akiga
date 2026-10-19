'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import RuleOutlined from '@mui/icons-material/RuleOutlined';
import AddIcon from '@mui/icons-material/Add';
import { Button, ChipPicker, SettingsRow, SettingsStack, TableSelectDrawer, useToast } from '@ds/components';
import { listApprovalPolicies, getApprovalPolicy } from '@/data/approval-policies';
import { getAppApprovalPolicy, setAppApprovalPolicy } from '@/data/app-approval-policy';
import { getApprovalHierarchy } from '@/data/governance';

/**
 * Which approval policy governs requests for this application — exactly one, or
 * none. One settings row: ChipPicker is Add until a policy is assigned, then
 * the policy name and a pencil in one capsule.
 */
export function ApplicationApprovalPolicyTab({ applicationId }: { applicationId: string }) {
  const toast = useToast();
  const router = useRouter();
  const [policyId, setPolicyId] = React.useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = React.useState(false);

  React.useEffect(() => {
    setPolicyId(getAppApprovalPolicy(applicationId));
  }, [applicationId]);

  const assign = (id: string | null) => {
    setPolicyId(id);
    setAppApprovalPolicy(applicationId, id);
  };

  // Only active policies can govern requests: a draft has no finished approval flow, so
  // assigning one would route every request for this application into nothing.
  const policies = React.useMemo(() => listApprovalPolicies().filter((p) => p.status === 'active'), []);
  const policy = policyId ? getApprovalPolicy(policyId) : null;

  return (
    <div className="w-full max-w-3xl">
      <SettingsStack>
        <SettingsRow
          surface="subtle"
          title="Approval policy"
          description={
            policy?.description ||
            'Choose which policy routes access requests for this application.'
          }
        >
          <ChipPicker
            items={policy ? [{ id: policy.id, name: policy.policyName }] : []}
            addLabel="Assign policy"
            editLabel={
              policy
                ? `Approval policy: ${policy.policyName}. Edit.`
                : 'Add approval policy'
            }
            onClick={() => setPickerOpen(true)}
          />
        </SettingsRow>
      </SettingsStack>

      {/* The table picker in single mode: a radio column, then name and what the policy does,
          with the chosen one previewed on the right — the same drawer every other
          pick-from-a-catalog surface uses. */}
      <TableSelectDrawer
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Approval policies"
        subtitle="One policy decides every access request for this application."
        icon={<RuleOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
        nameHeader="Policy"
        descriptionHeader="Description"
        entity="approval policy"
        entityPlural="approval policies"
        selectionMode="single"
        // Policies carry no risk score — the column would read 0 on every row.
        showRisk={false}
        // The level count is a fact about the policy, not part of what it says it does, so it
        // has its own column rather than riding in the description.
        extraColumns={[{ id: 'levels', header: 'Approval levels', width: 130, align: 'right' }]}
        rows={policies.map((p) => ({
          id: p.id,
          name: p.policyName,
          description: p.description || '—',
          data: { levels: getApprovalHierarchy(p.id)?.levels.length ?? 0 },
        }))}
        selectedIds={policyId ? [policyId] : []}
        onApply={(ids) => {
          const id = ids[0];
          if (!id) return;
          assign(id);
          toast.success(`“${getApprovalPolicy(id)?.policyName ?? 'Policy'}” now governs this application`);
        }}
        // No active policy yet: say so, and send the admin to create one rather than leave
        // them at an empty table. The list page opens its create drawer on `?create=1`.
        emptyTitle="No approval policies"
        emptyIcon={<RuleOutlined />}
        emptyMessage="Approval policies define who approves access requests and in what order. Create one to assign it here."
        emptyAction={
          <Button
            size="sm"
            startIcon={<AddIcon sx={{ fontSize: 18 }} />}
            onClick={() => router.push('/iga/automation/approval-policies?create=1')}
          >
            Create approval policy
          </Button>
        }
        confirmLabel="Assign policy"
      />
    </div>
  );
}

export default ApplicationApprovalPolicyTab;
