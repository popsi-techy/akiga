'use client';

import * as React from 'react';
import { useParams } from 'next/navigation';
import { DetailNotFound, DetailShellSkeleton } from '@/components/product/directory';
import { CampaignAnalysis } from '@/components/product/certifications/CampaignAnalysis';
import { getCertification, type Certification } from '@/data/certifications';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';

export default function CampaignAnalysisPage() {
  const id = String(useParams().id);
  // localStorage-backed: read after mount, so the server and the client agree on the first paint.
  const [campaign, setCampaign] = React.useState<Certification | null | undefined>(undefined);
  React.useEffect(() => setCampaign(getCertification(id) ?? null), [id]);
  useSetBreadcrumbs([
    { label: 'Access Certification', href: '/iga/certifications' },
    { label: campaign?.name ?? 'Campaign Analysis' },
  ]);
  if (campaign === undefined) return <DetailShellSkeleton />;
  if (!campaign || (campaign.status !== 'launched' && campaign.status !== 'completed'))
    return <DetailNotFound title="Campaign Not Found" backHref="/iga/certifications" backLabel="Back to Access Certification" />;
  return <CampaignAnalysis campaign={campaign} />;
}
