'use client';

import { AllIdentitiesOverview } from '@/components/product/directory/AllIdentitiesOverview';

/**
 * `/iga/directory/all-identities/v2` — demo only: the same overview for an estate with no orphan
 * accounts and no SoD violations, to show how the clean state reads.
 */
export default function AllIdentitiesV2Page() {
  return <AllIdentitiesOverview clearDemo />;
}
