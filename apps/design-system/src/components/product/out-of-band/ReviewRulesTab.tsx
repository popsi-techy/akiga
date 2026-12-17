'use client';

import * as React from 'react';
import { watchableAttributes } from '@/data/out-of-band';
import { oobPolicies, type OobPolicy } from '@/data/out-of-band-policies';
import { OutOfBandReviewTable } from './OutOfBandReviewTable';

/** A policy's review rules. Saves as it changes, like the other application policies. */
export function ReviewRulesTab({ policy, onChange }: { policy: OobPolicy; onChange: (p: OobPolicy) => void }) {
  const attributes = React.useMemo(() => watchableAttributes(), []);
  return (
    <div className="h-full min-h-0">
      <OutOfBandReviewTable
        value={policy.rules}
        onChange={(rules) => {
          const next = oobPolicies.update(policy.id, { rules });
          if (next) onChange(next);
        }}
        attributes={attributes}
        fillHeight
      />
    </div>
  );
}
