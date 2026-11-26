'use client';

import * as React from 'react';
import { notFound, useParams } from 'next/navigation';
import { ComplianceFrameworkWorkspace } from '@/components/product/reports';
import { frameworkById } from '@/data/reports';

/**
 * `/iga/reports/compliance/[id]/v5` — the V3 page with each control consideration as a card:
 * its reference and lead-in over a table of what it holds, parent items rolling up their own.
 */
export default function ComplianceFrameworkV5Page() {
  const params = useParams<{ id: string }>();
  const framework = frameworkById(params.id);
  if (!framework || !framework.href) notFound();
  return (
    <React.Suspense fallback={null}>
      <ComplianceFrameworkWorkspace framework={framework} layout="v5" />
    </React.Suspense>
  );
}
