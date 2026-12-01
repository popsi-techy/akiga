'use client';

import * as React from 'react';
import { AccessCertificationReview } from '../AccessCertificationReview';
import { EntitlementOwnerReview } from '@/components/product/certifications/EntitlementOwnerReview';
import { UserManagerReview } from '@/components/product/certifications/UserManagerReview';
import { GroupedReview } from '@/components/product/certifications/GroupedReview';
import { REVIEW_CAMPAIGN_ID } from '@/data/reviewer-certification';
import { getCertification, type CertificationTypeId } from '@/data/certifications';

/**
 * One review assigned to the reviewer, worked the way its type asks: a manager verifies their
 * reports first, an entitlement owner goes entitlement by entitlement, an application owner, role
 * owner or orphan reviewer goes application by application or role by role, and the
 * account-verification review keeps its own flow.
 */
export default function ReviewerCertificationPage({ params }: { params: { id: string } }) {
  // Store-backed: the type is read after mount.
  const [type, setType] = React.useState<CertificationTypeId | null | undefined>(undefined);
  React.useEffect(() => setType(getCertification(params.id)?.type ?? null), [params.id]);

  if (params.id === REVIEW_CAMPAIGN_ID) return <AccessCertificationReview />;
  if (type === undefined) return null;
  if (type === 'user-manager') return <UserManagerReview campaignId={params.id} />;
  if (type === 'application-owner' || type === 'role-owner' || type === 'orphan-account') return <GroupedReview campaignId={params.id} />;
  return <EntitlementOwnerReview campaignId={params.id} />;
}
