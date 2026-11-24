'use client';

import * as React from 'react';
import { notFound, useParams } from 'next/navigation';
import { ComplianceFrameworkWorkspace } from '@/components/product/reports';
import { frameworkById } from '@/data/reports';

/**
 * `/iga/reports/compliance/[id]/v3` — the detail on the left, and coverage, the scope note and Generate Package
 * docked on the right. Sits beside V1 and V2 for comparison.
 */
export default function ComplianceFrameworkV3Page() {
  const params = useParams<{ id: string }>();
  const framework = frameworkById(params.id);
  if (!framework || !framework.href) notFound();
  return (
    <React.Suspense fallback={null}>
      <ComplianceFrameworkWorkspace framework={framework} layout="v3" />
    </React.Suspense>
  );
}
