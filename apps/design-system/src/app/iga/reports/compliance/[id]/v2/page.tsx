'use client';

import * as React from 'react';
import { notFound, useParams } from 'next/navigation';
import { ComplianceFrameworkWorkspace } from '@/components/product/reports';
import { frameworkById } from '@/data/reports';

/**
 * `/iga/reports/compliance/[id]/v2` — the framework as one workspace (no tabs): period,
 * readiness, every requirement, and the package rail. Sits beside V1 for comparison.
 */
export default function ComplianceFrameworkV2Page() {
  const params = useParams<{ id: string }>();
  const framework = frameworkById(params.id);
  if (!framework || !framework.href) notFound();
  return (
    <React.Suspense fallback={null}>
      <ComplianceFrameworkWorkspace framework={framework} />
    </React.Suspense>
  );
}
