'use client';

import { PolicyListScreen } from '@/components/product/policies/PolicyListScreen';
import { PROVISIONING_KIND } from '@/components/product/fulfillment/provisioningKind';

export default function ProvisioningPoliciesPage() {
  return <PolicyListScreen kind={PROVISIONING_KIND} />;
}
