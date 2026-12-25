import AssignmentOutlined from "@mui/icons-material/AssignmentOutlined";
import type { PolicyKind } from "@/components/product/policies/policyKind";
import { listApplications } from "@/data/directory";
import {
  applicationHasOob,
  chosenPolicyFor,
  coveredApplicationIds,
  fulfillmentPolicies,
  policyUsesOf,
  type ProvisioningPolicy,
} from "@/data/fulfillment-policies";
import { setProvisioningPolicyUses } from "@/data/out-of-band";
import { ProvisioningSettingsTab } from "./ProvisioningSettingsTab";

/**
 * One policy for both directions of a change (PDR-0017): who reviews changes made outside IGA, and who
 * completes manual provisioning tasks. An application can follow it for one of them or both (PDR-0023);
 * whatever it follows no policy for goes to the Default Policy.
 */
export const PROVISIONING_KIND: PolicyKind<ProvisioningPolicy> = {
  store: {
    ...fulfillmentPolicies,
    // Removing drops both uses, so nothing of the policy is left behind.
    removeApplication: (id, applicationId) => {
      setProvisioningPolicyUses(applicationId, id, { fulfillment: false, oob: false });
      return fulfillmentPolicies.get(id);
    },
  },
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
  uses: {
    options: [
      {
        id: "oob",
        label: "Out-of-Band Change Verification",
        short: "Out-of-Band Changes",
        description: "Who verifies changes made directly in the application.",
        unavailable: {
          when: (id) => !applicationHasOob(id),
          reason: "Identity sources and applications that are not connected have no out-of-band changes.",
        },
      },
      {
        id: "fulfillment",
        label: "Manual Task Fulfillment",
        short: "Manual Tasks",
        description: "Who completes work in the application that is not automated.",
      },
    ],
    of: policyUsesOf,
    set: (policyId, applicationIds, change) =>
      applicationIds.forEach((a) => setProvisioningPolicyUses(a, policyId, change)),
  },
  currentPolicy: (id) => {
    const names = (["oob", "fulfillment"] as const)
      .filter((use) => use === "fulfillment" || applicationHasOob(id))
      .map((use) => chosenPolicyFor(id, use)?.name ?? "Default Policy");
    return [...new Set(names)].join(", ");
  },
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
