'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

/**
 * Out-of-Band Changes moved into Provisioning as a tab. Old links (notifications, bookmarks) land on
 * that tab, keeping an `?application=` filter.
 */
function OutOfBandChangesRedirect() {
  const router = useRouter();
  const application = useSearchParams().get('application');
  React.useEffect(() => {
    const query = application ? `&application=${encodeURIComponent(application)}` : '';
    router.replace(`/iga/provisioning-tasks?tab=out-of-band${query}`);
  }, [application, router]);
  return null;
}

/** Under Suspense: `useSearchParams` fails the static build without a boundary. */
export default function OutOfBandChangesPage() {
  return (
    <React.Suspense fallback={null}>
      <OutOfBandChangesRedirect />
    </React.Suspense>
  );
}
