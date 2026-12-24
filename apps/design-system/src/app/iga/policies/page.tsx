'use client';

import { NavGroupPage } from '@/components/product/NavGroupPage';
import { listApprovalPolicies } from '@/data/approval-policies';
import { listBirthrightPolicies } from '@/data/birthright';
import { fulfillmentPolicies } from '@/data/fulfillment-policies';
import { listSodPolicies } from '@/data/sod-policies';

const counts = () => ({
  'sod-policies': listSodPolicies().length,
  'approval-policies': listApprovalPolicies().length,
  'birthright-policies': listBirthrightPolicies().length,
  'provisioning-policies': fulfillmentPolicies.list().length,
});

/** `/iga/policies` — what Policies in the sidebar opens: every kind of policy. */
export default function PoliciesPage() {
  return <NavGroupPage groupId="policies" counts={counts} />;
}
