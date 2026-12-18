'use client';

import { useParams } from 'next/navigation';
import { PolicyDetailScreen } from '@/components/product/policies/PolicyDetailScreen';
import { PROVISIONING_KIND } from '@/components/product/fulfillment/provisioningKind';

export default function ProvisioningPolicyPage() {
  const { id } = useParams<{ id: string }>();
  return <PolicyDetailScreen kind={PROVISIONING_KIND} id={id} />;
}
