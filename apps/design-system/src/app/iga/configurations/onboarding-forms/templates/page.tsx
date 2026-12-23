'use client';

import { FormTemplateGallery } from '@/components/product/onboarding-forms/FormTemplateGallery';
import { FORMS_HREF } from '@/components/product/onboarding-forms/labels';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';

/** Create Form: choose a starting point, the same as a new workflow. */
export default function OnboardingFormTemplatesPage() {
  useSetBreadcrumbs([
    { label: 'System Settings', href: '/iga/configurations' },
    { label: 'External Onboarding Forms', href: FORMS_HREF },
    { label: 'New Form' },
  ]);

  return (
    <div className="ds-bleed-x -my-6 flex h-[calc(100%+3rem)] flex-col">
      <FormTemplateGallery />
    </div>
  );
}
