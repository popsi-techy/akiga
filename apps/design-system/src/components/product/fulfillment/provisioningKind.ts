import AssignmentOutlined from "@mui/icons-material/AssignmentOutlined";
import type { PolicyKind } from "@/components/product/policies/policyKind";
import { OutOfBandReviewTab } from "@/components/product/out-of-band/OutOfBandReviewTab";
import { listApplications } from "@/data/directory";
import {
  assignedCount,
  coveredApplicationIds,
  customAssignments,
  fulfillmentPolicies,
  reviewedCount,
  type ProvisioningPolicy,
} from "@/data/fulfillment-policies";
import { followProvisioningPolicy, oobUsesOwnRules } from "@/data/out-of-band";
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
      applicationIds.forEach((a) => followProvisioningPolicy(a, id));
      return fulfillmentPolicies.get(id);
    },
  },
  href: "/iga/provisioning-policies",
  name: "Provisioning Policy",
  namePlural: "Provisioning Policies",
  lead: "Set who completes manual provisioning tasks, and which changes made outside IGA are reviewed and by whom.",
  Icon: AssignmentOutlined,
  example: {
    name: "Finance Systems",
    description:
      "Finance makes every ledger change and reviews changes made outside IGA",
  },
  applications: listApplications,
  coveredIds: coveredApplicationIds,
  fallback: {
    plural: "follow the Default Policy",
    singular: "follows the Default Policy",
  },
  fallbackLabel: (id) =>
    customAssignments(id) || oobUsesOwnRules(id)
      ? "Custom Settings"
      : "Default Policy",
  settings: {
    label: "Task Assignment",
    count: assignedCount,
    Tab: TaskAssignmentTab,
  },
  tabs: [
    {
      value: "out-of-band",
      label: "Out-of-Band Review",
      count: reviewedCount,
      Tab: OutOfBandReviewTab,
    },
  ],
};
