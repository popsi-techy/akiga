'use client';

import * as React from 'react';
import { InfoBanner } from '@ds/components';
import { watchableAttributes } from '@/data/out-of-band';
import { oobPolicies, type OobPolicy } from '@/data/out-of-band-policies';
import { OutOfBandReviewTable } from './OutOfBandReviewTable';

/** A policy's review rules. Saves as it changes, like the other application policies. */
export function ReviewRulesTab({ policy, onChange }: { policy: OobPolicy; onChange: (p: OobPolicy) => void }) {
  const attributes = React.useMemo(() => watchableAttributes(), []);
  return (
    <div className="flex flex-col gap-4">
      {/* Until it is active, the page already says the policy is not in effect. */}
      {policy.status === 'active' ? (
        <InfoBanner description="These rules apply to changes found from now on. Changes already waiting for review stay pending." />
      ) : null}
      <OutOfBandReviewTable
        value={policy.rules}
        onChange={(rules) => {
          const next = oobPolicies.update(policy.id, { rules });
          if (next) onChange(next);
        }}
        attributes={attributes}
      />
    </div>
  );
}
