import DifferenceOutlined from '@mui/icons-material/DifferenceOutlined';
import type { PolicyKind } from '@/components/product/policies/policyKind';
import { listApplications } from '@/data/directory';
import { OOB_CHANGE_TYPES, listOobChanges, oobReviewOn, setOobReview, supportsOutOfBand, type OobChange } from '@/data/out-of-band';
import { oobPolicies, type OobPolicy } from '@/data/out-of-band-policies';
import { ReviewRulesTab } from './ReviewRulesTab';

/** Applications a sync can find changes in: connected, and not where identities come from. */
const applications = () => listApplications().filter((a) => a.externalProvisioning === 'enabled' && supportsOutOfBand(a.id));

/** Changes found in every one of them, newest first. */
export const listAllOobChanges = (): OobChange[] =>
  applications()
    .flatMap((a) => listOobChanges(a.id))
    .sort((a, b) => b.detectedAt.localeCompare(a.detectedAt));

export const OOB_KIND: PolicyKind<OobPolicy> = {
  store: {
    ...oobPolicies,
    // Following a policy is asking for review, so an application with review off has it turned on.
    addApplications: (id, applicationIds) => {
      const next = oobPolicies.addApplications(id, applicationIds);
      if (next) applicationIds.filter((a) => !oobReviewOn(a)).forEach((a) => setOobReview(a, true));
      return next;
    },
  },
  href: '/iga/out-of-band-policies',
  name: 'Out-of-Band Detection Policy',
  namePlural: 'Out-of-Band Detection Policies',
  lead: 'Set which changes made outside IGA need review, for one or more applications.',
  Icon: DifferenceOutlined,
  example: { name: 'Finance Applications', description: 'Finance reviews every change made outside IGA' },
  applications,
  coveredIds: (p) =>
    applications()
      .filter((a) => p.applicationIds.includes(a.id))
      .map((a) => a.id),
  fallback: { plural: 'use their custom settings', singular: 'uses its custom settings' },
  fallbackLabel: () => 'Custom Settings',
  settings: {
    label: 'Review Rules',
    count: (p) => OOB_CHANGE_TYPES.filter((t) => p.rules.detect[t.id]).length,
    Tab: ReviewRulesTab,
  },
};
