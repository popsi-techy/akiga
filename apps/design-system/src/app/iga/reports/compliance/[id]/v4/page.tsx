'use client';

import * as React from 'react';
import { notFound, useParams } from 'next/navigation';
import { ComplianceFrameworkWorkspace } from '@/components/product/reports';
import { frameworkById } from '@/data/reports';

/**
 * `/iga/reports/compliance/[id]/v4` — the V3 page read from the evidence side: each report
 * carries the clauses it is tagged with, and the requirement view is produced from those tags.
 */
export default function ComplianceFrameworkV4Page() {
  const params = useParams<{ id: string }>();
  const framework = frameworkById(params.id);
  if (!framework || !framework.href) notFound();
  return (
    <React.Suspense fallback={null}>
      <ComplianceFrameworkWorkspace framework={framework} layout="v4" />
    </React.Suspense>
  );
}
