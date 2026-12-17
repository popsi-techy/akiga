'use client';

import { PolicyListScreen } from '@/components/product/policies/PolicyListScreen';
import { OOB_KIND } from '@/components/product/out-of-band/oobKind';

export default function OutOfBandPoliciesPage() {
  return <PolicyListScreen kind={OOB_KIND} />;
}
