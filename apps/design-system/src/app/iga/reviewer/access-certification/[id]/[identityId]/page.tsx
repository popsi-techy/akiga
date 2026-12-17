'use client';

import { UserAccessReview } from '@/components/product/certifications/UserAccessReview';

/** A manager reviews everything one of their direct reports can access. */
export default function UserAccessReviewPage({ params }: { params: { id: string; identityId: string } }) {
  return <UserAccessReview campaignId={params.id} identityId={params.identityId} />;
}
