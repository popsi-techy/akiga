'use client';

import * as React from 'react';
import { notFound, useParams } from 'next/navigation';
import { ComplianceFrameworkWorkspace } from '@/components/product/reports';
import { frameworkById } from '@/data/reports';

/**
 * `/iga/reports/compliance/[id]/v6` — the plain version: one summary in words, then the control
 * considerations that need attention, then the ones already evidenced.
 */
export default function ComplianceFrameworkV6Page() {
  const params = useParams<{ id: string }>();
  const framework = frameworkById(params.id);
  if (!framework || !framework.href) notFound();
  return (
    <React.Suspense fallback={null}>
      <ComplianceFrameworkWorkspace framework={framework} layout="v6" />
    </React.Suspense>
  );
}
