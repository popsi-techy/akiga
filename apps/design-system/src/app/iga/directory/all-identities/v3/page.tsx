'use client';

import { AllIdentitiesOverview } from '@/components/product/directory/AllIdentitiesOverview';

/**
 * `/iga/directory/all-identities/v3` — demo only: the V1 layout with every card, for an estate with
 * no orphan accounts and no SoD violations, so both cards show their empty state.
 */
export default function AllIdentitiesV3Page() {
  return <AllIdentitiesOverview emptyCards />;
}
