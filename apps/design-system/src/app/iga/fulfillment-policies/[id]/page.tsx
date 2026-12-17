'use client';

import { useParams } from 'next/navigation';
import { PolicyDetailScreen } from '@/components/product/policies/PolicyDetailScreen';
import { FULFILLMENT_KIND } from '@/components/product/fulfillment/fulfillmentKind';

export default function FulfillmentPolicyPage() {
  const { id } = useParams<{ id: string }>();
  return <PolicyDetailScreen kind={FULFILLMENT_KIND} id={id} />;
}
