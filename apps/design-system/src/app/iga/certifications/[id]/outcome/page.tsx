'use client';

import * as React from 'react';
import { useParams } from 'next/navigation';
import { DetailNotFound, DetailShellSkeleton } from '@/components/product/directory';
import { CampaignOutcome } from '@/components/product/certifications/CampaignOutcome';
import { getCertification, type Certification } from '@/data/certifications';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';

export default function CampaignOutcomePage() {
  const id = String(useParams().id);
  const [campaign, setCampaign] = React.useState<Certification | null | undefined>(undefined);
  React.useEffect(() => setCampaign(getCertification(id) ?? null), [id]);
  useSetBreadcrumbs([
    { label: 'Access Certification', href: '/iga/certifications' },
    { label: campaign?.name ?? 'Campaign', href: `/iga/certifications/${id}` },
    { label: 'Campaign Outcome' },
  ]);
  if (campaign === undefined) return <DetailShellSkeleton />;
  // Only a finished campaign has an outcome to show.
  if (!campaign || campaign.status !== 'completed')
    return <DetailNotFound title="Campaign Outcome Not Available" backHref="/iga/certifications" backLabel="Back to Access Certification" />;
  return <CampaignOutcome campaign={campaign} />;
}
