'use client';

import * as React from 'react';
import { notFound, useParams } from 'next/navigation';
import { AccessCertificationCampaignReport } from '@/components/product/reports/AccessCertificationReport';
import { AccessRequestApprovalReport } from '@/components/product/reports/AccessRequestReport';
import { SodBreachesUserReport } from '@/components/product/reports/SodBreachesReport';
import { OPERATIONAL_REPORTS } from '@/data/reports';

/**
 * `/iga/reports/view/[id]/[campaignId]`: one record inside a two-way report, a certification
 * campaign or an access request.
 */
export default function CampaignReportPage() {
  const params = useParams<{ id: string; campaignId: string }>();
  const register = OPERATIONAL_REPORTS.find((r) => r.id === params.id);
  if (!register) notFound();
  if (register.id === 'access-certification') return <AccessCertificationCampaignReport register={register} campaignId={params.campaignId} />;
  if (register.id === 'access-request-and-approval') return <AccessRequestApprovalReport register={register} requestId={params.campaignId} />;
  if (register.id === 'sod-breaches') return <SodBreachesUserReport register={register} userKey={params.campaignId} />;
  notFound();
}
