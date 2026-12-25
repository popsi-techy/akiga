'use client';

import * as React from 'react';
import { Avatar, IdentityCell, Meter, StatusChip, Pressable } from '@ds/components';
import type { LicenseAssignment, ReclaimCandidate } from '@/data/license-governance';
import { formatDate } from '@/lib/datetime';

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Who holds a license. `showState` marks a user who left and an account nobody owns. */
export function HolderCell({ holder, showState = false }: { holder: LicenseAssignment; showState?: boolean }) {
  return (
    <IdentityCell
      name={holder.holder}
      email={holder.email}
      kind={holder.identityName ? 'person' : 'entity'}
      trailing={
        !showState ? undefined : holder.identityGone ? (
          <StatusChip intent="neutral" label="Inactive" />
        ) : holder.identityName ? undefined : (
          <StatusChip intent="warning" label="Orphan" />
        )
      }
    />
  );
}

/** A record's name over its description. It is the row's way in (ADR-0037), so it is a button. */
export function NameButton({ name, description, onClick }: { name: string; description?: string; onClick: () => void }) {
  return (
    <Pressable
      look="plain"
      corner="sm"
      onClick={onClick}
      className="ds-row-link flex w-full min-w-0 items-center gap-2.5"
    >
      <Avatar name={name} size="s" kind="entity" />
      <span className="min-w-0">
        <span className="block truncate text-body-sm-medium text-text-primary">{name}</span>
        {description ? (
          <span className="block truncate text-caption text-text-secondary" title={description}>
            {description}
          </span>
        ) : null}
      </span>
    </Pressable>
  );
}

/** "14 of 25" over a bar. */
export function UsageCell({ assigned, total, label }: { assigned: number; total: number; label: string }) {
  return (
    <div className="space-y-1">
      <span className="block tabular-nums text-text-primary">
        {assigned} of {total}
      </span>
      <Meter value={assigned} max={total} color="var(--ds-color-chart-series1)" ariaLabel={`${label}: ${assigned} of ${total} assigned`} />
    </div>
  );
}

export const lastSignIn = (a: LicenseAssignment) => (a.lastSignInAt ? formatDate(a.lastSignInAt) : 'Never');
export const unusedReason = (a: LicenseAssignment) => (a.lastSignInAt ? `No sign-in for ${plural(a.inactiveDays, 'day')}` : 'Never signed in');

/** Under the reason: that the user left or the account has no owner, then the policy that flagged it. */
export const reasonNote = (c: ReclaimCandidate) =>
  [c.identityGone ? 'Inactive user' : c.identityName ? null : 'Orphan account', c.policyName].filter(Boolean).join(' · ');
