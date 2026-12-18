'use client';

/** What the request steps share about one requested item: how long it lasts, and the SoD policies it breaks. */
import * as React from 'react';
import { DatePicker, InfoBanner } from '@ds/components';
import { validUntilNote } from '@/components/product/certifications/ReviewParts';
import type { AccessRequestItem } from '@/data/access-request-types';
import type { MyEntitlement } from '@/data/my-assets';
import type { ConflictingAccess, RequestSodConflict } from '@/data/request-sod';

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

const sourceOf = (a: ConflictingAccess) => (a.roleName ? `from ${a.roleName}` : a.extended ? 'extended here' : a.itemId ? 'requested here' : 'already held');

/**
 * The SoD policies this request breaks, with both sides of each conflict (BR-SOD). It warns and does
 * not block: the approver sees the same violation and decides.
 */
export function RequestSodNotice({ conflicts }: { conflicts: RequestSodConflict[] }) {
  if (!conflicts.length) return null;
  const one = conflicts.length === 1;
  return (
    <div role="status">
      <InfoBanner
        tone="danger"
        layout="stacked"
        title={one ? 'SoD Violation' : `${conflicts.length} SoD Violations`}
        description={
          one
            ? `One person should not have this access together under the ${conflicts[0].policyName}.`
            : 'One person should not have this access together.'
        }
        details={
          <>
            <ul className="m-0 list-disc space-y-1 pl-4">
              {conflicts.map((c) => (
                <li key={c.policyId}>
                  {!one && <span className="font-emphasis">{c.policyName}: </span>}
                  {c.access.map((a, i) => (
                    <React.Fragment key={`${a.applicationName}/${a.name}`}>
                      {i > 0 && ' with '}
                      <span className="font-emphasis">{a.name}</span> ({a.applicationName}, {sourceOf(a)})
                    </React.Fragment>
                  ))}
                </li>
              ))}
            </ul>
            <p className="mt-2">Remove the conflicting access, or submit the request and the approver will see this violation.</p>
          </>
        }
      />
    </div>
  );
}
