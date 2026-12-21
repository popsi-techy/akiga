'use client';

/** What the request steps share about one requested item: how long it lasts. */
import * as React from 'react';
import { DatePicker, StatusChip, formatDateShort, formatTime12 } from '@ds/components';
import { validUntilNote } from '@/components/product/certifications/ReviewParts';
import type { AccessRequestItem } from '@/data/access-request-types';
import type { MyEntitlement } from '@/data/my-assets';

/** Tomorrow, `YYYY-MM-DD`: the earliest temporary access can end. */
function tomorrow() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** An extension cannot end before the access it extends: the day after it ends is the earliest. */
function earliest(item: AccessRequestItem) {
  if (!item.extendsFrom) return tomorrow();
  const next = new Date(Date.parse(item.extendsFrom) + 86_400_000).toISOString().slice(0, 10);
  return next > tomorrow() ? next : tomorrow();
}

/** Access the person has, as an item that extends it. Starts permanent, like new access. */
export function extensionItem(e: MyEntitlement): AccessRequestItem {
  return {
    entitlementId: e.id,
    entitlementName: e.name,
    applicationId: e.applicationId,
    applicationName: e.application,
    risk: e.risk,
    accessDurationKind: 'permanent',
    extendsFrom: e.accessTill ?? undefined,
  };
}

/** How long the access lasts, read-only: Permanent, or Until a date and time. Set in the Add Entitlements drawer. */
export function DurationLabel({ item }: { item: AccessRequestItem }) {
  return (
    <StatusChip
      dot={false}
      intent="neutral"
      label={
        item.accessDurationKind === 'permanent' || !item.accessDurationUntil
          ? 'Permanent'
          : `Until ${formatDateShort(item.accessDurationUntil)}${item.accessDurationUntilTime ? `, ${formatTime12(item.accessDurationUntilTime)}` : ''}`
      }
    />
  );
}

/** The certification "Valid Until" control: a Permanent switch, or an end date and time. */
export function DurationControl({ item, onChange }: { item: AccessRequestItem; onChange: (patch: Partial<AccessRequestItem>) => void }) {
  return (
    <DatePicker
      ariaLabel={`${item.extendsFrom ? 'Extend until' : 'Access duration'} for ${item.entitlementName}`}
      value={item.accessDurationUntil ?? ''}
      time={item.accessDurationUntilTime ?? ''}
      allowPermanent
      permanent={item.accessDurationKind === 'permanent'}
      timeNote={validUntilNote}
      min={earliest(item)}
      onChange={(day, time, permanent) =>
        onChange(
          permanent
            ? { accessDurationKind: 'permanent', accessDurationUntil: undefined, accessDurationUntilTime: undefined }
            : { accessDurationKind: 'temporary', accessDurationUntil: day, accessDurationUntilTime: time },
        )
      }
    />
  );
}

/**
 * What kind of request an item is, as a type chip (no state dot, ADR-0022): new access in the info blue,
 * an extension of access already held in the caution amber.
 */
export function RequestKindChip({ item }: { item: AccessRequestItem }) {
  return item.extendsFrom ? (
    <StatusChip intent="caution" dot={false} label="Extension" />
  ) : (
    <StatusChip intent="info" dot={false} label="New Access" />
  );
}
