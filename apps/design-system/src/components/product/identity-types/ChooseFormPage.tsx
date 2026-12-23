'use client';

import * as React from 'react';
import { DetailNotFound, DetailShellSkeleton } from '@/components/product/directory';
import { FormTemplateGallery } from '@/components/product/onboarding-forms/FormTemplateGallery';
import { TYPES_HREF, typeHref } from '@/components/product/onboarding-forms/labels';
import { SettingsDenied, useAdminSettings } from '@/components/product/settings/SettingsChrome';
import { getIdentityType, type IdentityType } from '@/data/external-onboarding';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';

/** The second step of adding an external type: what its onboarding form starts from. */
export function ChooseFormPage({ typeId }: { typeId: string }) {
  const allowed = useAdminSettings();
  const [type, setType] = React.useState<IdentityType | null | undefined>(undefined);
  React.useEffect(() => setType(getIdentityType(typeId) ?? null), [typeId]);

  useSetBreadcrumbs([
    { label: 'System Settings', href: '/iga/configurations' },
    { label: 'Identity Types', href: TYPES_HREF },
    { label: type?.name ?? 'Identity Type', href: typeHref(typeId) },
    { label: 'Select Form' },
  ]);

  if (!allowed) return <SettingsDenied />;
  if (type === undefined) return <DetailShellSkeleton />;
  // An internal type has no onboarding form.
  if (type?.identityClass !== 'external')
    return <DetailNotFound title="Identity Type Not Found" backHref={TYPES_HREF} backLabel="Back to Identity Types" />;

  return (
    <div className="ds-bleed-x -my-6 flex h-[calc(100%+3rem)] flex-col">
      <FormTemplateGallery typeId={typeId} />
    </div>
  );
}
