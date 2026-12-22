'use client';

import { useParams, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { FormBuilder } from '@/components/product/onboarding-forms/FormBuilder';

function Builder() {
  const from = useSearchParams().get('from') ?? undefined;
  return <FormBuilder formId={String(useParams().id)} fromVersionId={from} />;
}

/** Under Suspense: `useSearchParams` fails the static build without a boundary. */
export default function OnboardingFormEditPage() {
  return (
    <Suspense fallback={null}>
      <Builder />
    </Suspense>
  );
}
