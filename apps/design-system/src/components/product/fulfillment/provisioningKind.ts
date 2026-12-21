import AssignmentOutlined from "@mui/icons-material/AssignmentOutlined";
import type { PolicyKind } from "@/components/product/policies/policyKind";
import { applicationIsIdentitySource, listApplications } from "@/data/directory";
import {
  assignedCount,
  applicationsUsing,
  coveredApplicationIds,
  policyUsesOf,
  customAssignments,
  fulfillmentPolicies,
  type ProvisioningPolicy,
} from "@/data/fulfillment-policies";
import { setProvisioningPolicyUses } from "@/data/out-of-band";
import { TaskAssignmentTab } from "./TaskAssignmentTab";

/**
 * One policy for both directions of a change (PDR-0017): who completes manual provisioning tasks, and
 * which changes made outside IGA are reviewed, by whom. Applications without one follow the Default
 * Policy.
 */
export const PROVISIONING_KIND: PolicyKind<ProvisioningPolicy> = {
  store: {
    ...fulfillmentPolicies,
    // Following a policy is following all of it: the application's own settings stop, and are kept.
    addApplications: (id, applicationIds) => {
      applicationIds.forEach((a) => setProvisioningPolicyUses(a, id, { fulfillment: true, oob: true }));
      return fulfillmentPolicies.get(id);
    },
    // Removing drops both uses, so nothing of it is left behind.
    removeApplication: (id, applicationId) => {
      setProvisioningPolicyUses(applicationId, id, { fulfillment: false, oob: false });
      return fulfillmentPolicies.get(id);
    },
  },
  href: "/iga/provisioning-policies",
  name: "Provisioning Policy",
  namePlural: "Provisioning Policies",
  lead: "Set who completes fulfillment tasks and who reviews out-of-band changes made outside IGA.",
  Icon: AssignmentOutlined,
  example: {
    name: "Finance Systems",
    description:
      "Finance handles every ledger change, in IGA or outside it",
  },
  applications: listApplications,
  // Listed for either use, so one that follows it only for out-of-band changes shows too.
  coveredIds: applicationsUsing,
  uses: {
    options: [
      { id: "fulfillment", label: "Fulfillment", description: "Who completes manual provisioning tasks." },
      {
        id: "oob",
        label: "Out-of-Band Changes",
        description: "Who verifies changes made outside IGA.",
        unavailable: { when: applicationIsIdentitySource, reason: "Identity sources have no out-of-band changes." },
      },
    ],
    of: policyUsesOf,
    set: (policyId, applicationIds, change) =>
      applicationIds.forEach((a) => setProvisioningPolicyUses(a, policyId, change)),
  },
  // Adding is for its tasks; one that follows it only for out-of-band changes can still be added.
  canAdd: (policy, id) => !coveredApplicationIds(policy).includes(id),
  fallback: {
    plural: "follow the Default Policy",
    singular: "follows the Default Policy",
  },
  fallbackLabel: (id) =>
    customAssignments(id)
      ? "Custom Settings"
      : "Default Policy",
  settings: {
    label: "Task Assignment",
    count: assignedCount,
    Tab: TaskAssignmentTab,
  },
};
