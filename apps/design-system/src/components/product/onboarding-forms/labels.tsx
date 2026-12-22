'use client';

import { StatusChip, type StatusIntent } from '@ds/components';
import type { FormVersion, FormVersionStatus } from '@/data/onboarding-forms';

export const FORMS_HREF = '/iga/configurations/onboarding-forms';
export const formHref = (id: string) => `${FORMS_HREF}/${id}`;

const VERSION_CHIP: Record<FormVersionStatus, { intent: StatusIntent; label: string }> = {
  active: { intent: 'success', label: 'Active' },
  draft: { intent: 'warning', label: 'Draft' },
  inactive: { intent: 'neutral', label: 'Inactive' },
};

/** "v3 · Active", the one chip every form screen shows for a version. */
export function VersionChip({ version }: { version: Pick<FormVersion, 'number' | 'status'> }) {
  const c = VERSION_CHIP[version.status];
  return <StatusChip intent={c.intent} label={`v${version.number} · ${c.label}`} />;
}

export const formatFormDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
