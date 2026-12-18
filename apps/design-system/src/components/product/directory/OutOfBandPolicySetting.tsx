"use client";

import * as React from "react";
import { ChipPicker } from "@ds/components";
import { PROVISIONING_KIND } from "@/components/product/fulfillment/provisioningKind";
import { listConnectionEvents } from "@/data/connection-events";
import {
  DEFAULT_POLICY_ID,
  fulfillmentPolicies,
} from "@/data/fulfillment-policies";
import {
  OOB_CHANGE_TYPES,
  customizeOob,
  followProvisioningPolicy,
  getOobSettings,
  oobUsesOwnRules,
} from "@/data/out-of-band";
import {
  OutOfBandEventDrawer,
  oobApprovalSummary,
} from "./OutOfBandEventDrawer";
import { PolicyChoiceSetting } from "./PolicyChoiceSetting";

/**
 * Which changes found in the application that IGA did not make become review tasks, and who reviews
 * them. Always managed (PDR-0017): by the application's Provisioning Policy, the Default Policy when
 * it has none, or rules of its own. A kind of change not held is accepted automatically.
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
  const [, reread] = React.useReducer((n: number) => n + 1, 0);
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  const changed = () => {
    reread();
    onChanged?.();
  };

  const settings = getOobSettings(applicationId);
  const reviewed = OOB_CHANGE_TYPES.filter(
    (t) => settings.detection.detect[t.id],
  ).map((t) => ({ id: t.id, name: t.changeLabel }));
  const fetching = listConnectionEvents(applicationId).some(
    (e) =>
      e.enabled &&
      (e.kind === "accounts-fetch" || e.kind === "entitlements-fetch"),
  );
  const policy = oobUsesOwnRules(applicationId)
    ? null
    : (fulfillmentPolicies.policyOf(applicationId) ??
      fulfillmentPolicies.get(DEFAULT_POLICY_ID));

  return (
    <>
      <PolicyChoiceSetting
        kind={PROVISIONING_KIND}
        title="Out-of-Band Detection"
        description="Changes made directly in the application that are held for review, and who reviews them. The rest are accepted automatically."
        note={
          fetching
            ? undefined
            : "Changes are found on sync. Turn on a fetch connection in Configure first."
        }
        policy={policy}
        custom={{
          summary: oobApprovalSummary(applicationId),
          control: (
            <ChipPicker
              items={reviewed}
              addLabel="Select Tasks"
              editLabel={`Tasks that need review: ${reviewed.map((t) => t.name).join(", ")}. Edit.`}
              onClick={() => setDrawerOpen(true)}
            />
          ),
        }}
        onCustom={() => {
          customizeOob(applicationId);
          changed();
        }}
        onAttach={(id) => {
          followProvisioningPolicy(applicationId, id);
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
    </>
  );
}
