import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined';
import type { PolicyKind } from '@/components/product/policies/policyKind';
import { listApplications } from '@/data/directory';
import { assignedCount, coveredApplicationIds, customAssignments, fulfillmentPolicies, type FulfillmentPolicy } from '@/data/fulfillment-policies';
import { TaskAssignmentTab } from './TaskAssignmentTab';

export const FULFILLMENT_KIND: PolicyKind<FulfillmentPolicy> = {
  store: fulfillmentPolicies,
  href: '/iga/fulfillment-policies',
  name: 'Fulfillment Policy',
  namePlural: 'Fulfillment Policies',
  lead: 'Set who completes manual provisioning tasks for each application.',
  Icon: AssignmentOutlined,
  example: { name: 'Finance Systems', description: 'Finance makes every ledger change' },
  applications: listApplications,
  coveredIds: coveredApplicationIds,
  fallback: { plural: 'follow the Default Policy', singular: 'follows the Default Policy' },
  fallbackLabel: (id) => (customAssignments(id) ? 'Custom Settings' : 'Default Policy'),
  settings: {
    label: 'Task Assignment',
    count: assignedCount,
    missing: (p) => (assignedCount(p) === 0 ? 'Assign an operation' : undefined),
    Tab: TaskAssignmentTab,
  },
};
