'use client';

import * as React from 'react';
import { notFound, useParams } from 'next/navigation';
import { ComplianceFrameworkWorkspace } from '@/components/product/reports';
import { frameworkById } from '@/data/reports';

/**
 * `/iga/reports/compliance/[id]` — a framework's evidence page: pick a scope, check the package's
 * readiness, generate it, and browse the evidence by control consideration.
 *
 * A framework that is catalogued but not built has no `href`, so nothing links here for it;
 * reaching it by typing the URL is a 404 rather than an empty page, because an empty page looks
 * like "nothing is evidenced" rather than "this framework does not exist yet".
 */
export default function ComplianceFrameworkPage() {
  const params = useParams<{ id: string }>();
  const framework = frameworkById(params.id);
  if (!framework || !framework.href) notFound();
  return (
    <React.Suspense fallback={null}>
      <ComplianceFrameworkWorkspace framework={framework} />
    </React.Suspense>
  );
}
