'use client';

import { PolicyListScreen } from '@/components/product/policies/PolicyListScreen';
import { FULFILLMENT_KIND } from '@/components/product/fulfillment/fulfillmentKind';

export default function FulfillmentPoliciesPage() {
  return <PolicyListScreen kind={FULFILLMENT_KIND} />;
}
