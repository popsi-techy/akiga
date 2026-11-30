'use client';

import * as React from 'react';
import { notFound, useParams } from 'next/navigation';
import { RegisterView } from '@/components/product/reports';
import { AccessCertificationReport } from '@/components/product/reports/AccessCertificationReport';
import { AccessRequestReport } from '@/components/product/reports/AccessRequestReport';
import { SodBreachesReport } from '@/components/product/reports/SodBreachesReport';
import { OPERATIONAL_REPORTS } from '@/data/reports';

/**
 * `/iga/reports/view/[id]` — one operational register.
 *
 * A register with no `href` is catalogued but not built, and nothing links here for it, so
 * arriving by URL is a 404 rather than an empty table. Access Certification reads two ways
 * (by campaign, by date range), so it has its own page.
 */
export default function RegisterPage() {
  const params = useParams<{ id: string }>();
  const register = OPERATIONAL_REPORTS.find((r) => r.id === params.id);
  if (!register || !register.href) notFound();
  if (register.id === 'access-certification') return <AccessCertificationReport register={register} />;
  if (register.id === 'access-request-and-approval') return <AccessRequestReport register={register} />;
  if (register.id === 'sod-breaches') return <SodBreachesReport register={register} />;
  return <RegisterView register={register} />;
}
