'use client';

import * as React from 'react';
import { useSearchParams } from 'next/navigation';
import { OobChangesQueue } from '@/components/product/out-of-band/OobChangesQueue';
import { listAllOobChanges } from '@/components/product/out-of-band/oobKind';

/**
 * Every application's out-of-band changes in one place, for the administrator. An application's
 * Overview links here with `?application=`, which filters the list to it.
 */
function OutOfBandChanges() {
  const applicationId = useSearchParams().get('application') ?? undefined;
  return (
    <OobChangesQueue
      title="Out-of-Band Changes"
      lead="Review changes made directly in applications, outside IGA."
      noun="Changes"
      pendingMessage="Changes made directly in an application appear here after its next sync."
      completedMessage="Changes that were accepted or reverted appear here."
      byApplication
      applicationId={applicationId}
      load={listAllOobChanges}
    />
  );
}

/** Under Suspense: `useSearchParams` fails the static build without a boundary. */
export default function OutOfBandChangesPage() {
  return (
    <React.Suspense fallback={null}>
      <OutOfBandChanges />
    </React.Suspense>
  );
}
