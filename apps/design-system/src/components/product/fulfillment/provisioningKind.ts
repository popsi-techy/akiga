import AssignmentOutlined from "@mui/icons-material/AssignmentOutlined";
import type { PolicyKind } from "@/components/product/policies/policyKind";
import { listApplications } from "@/data/directory";
import {
  assignedCount,
  coveredApplicationIds,
  customAssignments,
  fulfillmentPolicies,
  type ProvisioningPolicy,
} from "@/data/fulfillment-policies";
import { followProvisioningPolicy } from "@/data/out-of-band";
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
  lead: "Set who handles each operation, whether IGA carries it out or it was made outside IGA.",
  Icon: AssignmentOutlined,
  example: {
    name: "Finance Systems",
    description:
      "Finance handles every ledger change, in IGA or outside it",
  },
  applications: listApplications,
  coveredIds: coveredApplicationIds,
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
