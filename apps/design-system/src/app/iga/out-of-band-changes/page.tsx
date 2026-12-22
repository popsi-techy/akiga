'use client';

import * as React from 'react';
import { useSearchParams } from 'next/navigation';
import { OobChangesQueue } from '@/components/product/out-of-band/OobChangesQueue';
import { listAllOobChanges } from '@/data/out-of-band';

/**
 * Every application's out-of-band changes in one place, for the administrator. An application's
 * Overview links here with `?application=`, which filters the list to it.
 */
function OutOfBandChanges() {
  const applicationId = useSearchParams().get('application') ?? undefined;
  return (
    <OobChangesQueue
      title="Out-of-Band Changes"
      lead="Verify changes made directly in your applications, then accept or revert them."
      noun="Changes"
      pendingMessage="Changes made directly in an application appear here after its next sync."
      completedMessage="Changes that were accepted or reverted appear here."
      applicationId={applicationId}
      load={listAllOobChanges}
      showAssignment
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
