'use client';

import { AllIdentitiesOverview } from '@/components/product/directory/AllIdentitiesOverview';

/**
 * `/iga/directory/all-identities/v2` — the overview with the three open risks (orphan accounts,
 * SoD violations, external identities past their end date) in one Risk Analysis card.
 */
export default function AllIdentitiesV2Page() {
  return <AllIdentitiesOverview variant="v2" />;
}
