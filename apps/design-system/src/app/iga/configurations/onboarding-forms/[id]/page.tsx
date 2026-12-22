'use client';

import { useParams } from 'next/navigation';
import { FormOverview } from '@/components/product/onboarding-forms/FormOverview';

export default function OnboardingFormPage() {
  return <FormOverview formId={String(useParams().id)} />;
}
