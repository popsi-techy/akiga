"use client";

import * as React from "react";
import { useToast } from "@ds/components";
import { watchableAttributes } from "@/data/out-of-band";
import {
  DEFAULT_POLICY_ID,
  fulfillmentPolicies,
  type ProvisioningPolicy,
} from "@/data/fulfillment-policies";
import { OutOfBandReviewTable } from "./OutOfBandReviewTable";

/**
 * A Provisioning Policy's Out-of-Band Review: which changes made outside IGA are held, and who
 * reviews each kind. Saves as it changes, like its task assignment.
 */
export function OutOfBandReviewTab({
  policy,
  onChange,
}: {
  policy: ProvisioningPolicy;
  onChange: (p: ProvisioningPolicy) => void;
}) {
  const toast = useToast();
  const attributes = React.useMemo(() => watchableAttributes(), []);
  const fallback = policy.isDefault
    ? undefined
    : fulfillmentPolicies.get(DEFAULT_POLICY_ID)?.rules.reviewers;
  const { reviewers, ...rules } = policy.rules;

  const save = (next: ProvisioningPolicy["rules"]) => {
    const saved = fulfillmentPolicies.update(policy.id, { rules: next });
    if (saved) onChange(saved);
  };

  return (
    <div className="h-full min-h-0">
      <OutOfBandReviewTable
        value={rules}
        onChange={(r) => save({ ...r, reviewers })}
        attributes={attributes}
        reviewers={{
          value: reviewers,
          fallback,
          isDefault: policy.isDefault,
          onChange: (next) => {
            const changed = Object.keys(next).filter(
              (t) =>
                JSON.stringify(next[t as keyof typeof next]) !==
                JSON.stringify(reviewers[t as keyof typeof reviewers]),
            );
            save({ ...policy.rules, reviewers: next });
            // One row shows its own change; several are worth a word.
            if (changed.length > 1)
              toast.success(
                `Reviewers updated for ${changed.length} kinds of change.`,
              );
          },
        }}
        fillHeight
      />
    </div>
  );
}
