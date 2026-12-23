'use client';

import { Suspense } from 'react';
import { useParams } from 'next/navigation';
import { IdentityTypePage } from '@/components/product/identity-types';

/** Under Suspense: `useSearchParams` fails the static build without a boundary. */
export default function Page() {
  const id = String(useParams().id);
  return (
    <Suspense fallback={null}>
      <IdentityTypePage typeId={id} />
    </Suspense>
  );
}
