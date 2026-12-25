import AssignmentOutlined from "@mui/icons-material/AssignmentOutlined";
import type { PolicyKind } from "@/components/product/policies/policyKind";
import { listApplications } from "@/data/directory";
import {
  coveredApplicationIds,
  fulfillmentPolicies,
  type ProvisioningPolicy,
} from "@/data/fulfillment-policies";
import { ProvisioningSettingsTab } from "./ProvisioningSettingsTab";

/**
 * One policy for both directions of a change (PDR-0017): who reviews changes made outside IGA, and who
 * completes manual provisioning tasks. An application follows one policy for both; applications without
 * one follow the Default Policy. Only policies apply: an application has no settings of its own.
 */
export const PROVISIONING_KIND: PolicyKind<ProvisioningPolicy> = {
  store: fulfillmentPolicies,
  href: "/iga/provisioning-policies",
  name: "Provisioning Policy",
  namePlural: "Provisioning Policies",
  lead: "Control how access stays in sync between your applications and this application.",
  Icon: AssignmentOutlined,
  example: {
    name: "Finance Systems",
    description: "Finance handles every ledger change, in the product or outside it",
  },
  applications: listApplications,
  coveredIds: coveredApplicationIds,
  fallback: {
    plural: "follow the Default Policy",
    singular: "follows the Default Policy",
  },
  fallbackLabel: () => "Default Policy",
  settings: {
    label: "Configure",
    // A policy that assigns nobody behaves exactly like the Default Policy, so it has nothing to activate.
    missing: (p) =>
      (p.oobReviewers?.length ?? 0) > 0 || Object.values(p.assignments).some((a) => (a?.length ?? 0) > 0)
        ? undefined
        : "Assign at least one change or task",
    Tab: ProvisioningSettingsTab,
  },
};
