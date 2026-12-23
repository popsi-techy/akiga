'use client';

import { Suspense } from 'react';
import { useParams } from 'next/navigation';
import { FormBuilder } from '@/components/product/onboarding-forms/FormBuilder';

/** Under Suspense: `useSearchParams` fails the static build without a boundary. */
export default function Page() {
  const id = String(useParams().id);
  return (
    <Suspense fallback={null}>
      <FormBuilder typeId={id} />
    </Suspense>
  );
}
