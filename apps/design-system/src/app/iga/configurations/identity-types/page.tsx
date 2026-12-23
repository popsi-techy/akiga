'use client';

import { Suspense } from 'react';
import { IdentityTypesListPage } from '@/components/product/settings/IdentityTypesListPage';

/** Under Suspense: `useSearchParams` fails the static build without a boundary. */
export default function IdentityTypesPage() {
  return (
    <Suspense fallback={null}>
      <IdentityTypesListPage />
    </Suspense>
  );
}
