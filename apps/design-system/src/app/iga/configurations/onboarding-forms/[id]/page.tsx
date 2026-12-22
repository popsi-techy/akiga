'use client';

import { useParams } from 'next/navigation';
import { FormBuilder } from '@/components/product/onboarding-forms/FormBuilder';

export default function OnboardingFormPage() {
  return <FormBuilder formId={String(useParams().id)} />;
}
