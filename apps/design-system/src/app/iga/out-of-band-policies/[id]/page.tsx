'use client';

import { useParams } from 'next/navigation';
import { PolicyDetailScreen } from '@/components/product/policies/PolicyDetailScreen';
import { OOB_KIND } from '@/components/product/out-of-band/oobKind';

export default function OutOfBandPolicyPage() {
  const { id } = useParams<{ id: string }>();
  return <PolicyDetailScreen kind={OOB_KIND} id={id} />;
}
