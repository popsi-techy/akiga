'use client';

import { SettingsPage } from '@ds/components';
import { oobPolicies, type OobPolicy } from '@/data/out-of-band-policies';
import { ReviewerFields } from './ReviewerFields';

/** Who reviews the changes a policy holds. Saves as it changes, like its review rules. */
export function ReviewersTab({ policy, onChange }: { policy: OobPolicy; onChange: (p: OobPolicy) => void }) {
  return (
    <SettingsPage>
      <ReviewerFields
        value={policy.rules.reviewers}
        onChange={(reviewers) => {
          const next = oobPolicies.update(policy.id, { rules: { ...policy.rules, reviewers } });
          if (next) onChange(next);
        }}
      />
    </SettingsPage>
  );
}
