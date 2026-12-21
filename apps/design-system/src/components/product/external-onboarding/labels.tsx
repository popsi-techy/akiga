'use client';

import * as React from 'react';
import { StatusChip } from '@ds/components';
import type { OnboardingStatus } from '@/data/external-onboarding';

export const ONBOARDING_LIST = '/iga/enduser/external-onboarding';

type Intent = React.ComponentProps<typeof StatusChip>['intent'];

export const ONBOARDING_STATUS_META: Record<OnboardingStatus, { label: string; intent: Intent }> = {
  pending: { label: 'Pending Approval', intent: 'warning' },
  active: { label: 'Approved', intent: 'success' },
  rejected: { label: 'Rejected', intent: 'danger' },
  withdrawn: { label: 'Withdrawn', intent: 'neutral' },
};

export function OnboardingStatusChip({ status }: { status: OnboardingStatus }) {
  const m = ONBOARDING_STATUS_META[status];
  return <StatusChip intent={m.intent} label={m.label} />;
}

/** The identity type as a type chip: no state dot (ADR-0022). */
export function IdentityTypeChip({ name }: { name: string }) {
  return <StatusChip intent="info" dot={false} label={name} />;
}
