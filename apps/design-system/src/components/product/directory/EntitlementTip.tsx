'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { HoverCard, InfoTip } from '@ds/components';
import type { EntitlementRow } from '@/data/directory';
import { AppBadge } from '../sod/labels';
import { RiskScoreChip } from './RiskScoreChip';

/**
 * What an entitlement is today, one hover away — the sibling of `IdentityTip`.
 *
 * Deliberately shows the **catalog's current** view and says so, because the
 * surface that uses it (an audit entry) sits beside a snapshot of how the same
 * entitlement looked when the event happened. Two sets of unlabelled risk scores
 * four rows apart is the confusion this card exists to avoid, so the heading
 * names which one you are reading. It never restates the recorded state.
 */
export function EntitlementTip({ entitlement }: { entitlement: EntitlementRow }) {
  const router = useRouter();
  return (
    <InfoTip
      label={`Details for ${entitlement.name}`}
      content={
        <HoverCard
          leading={<AppBadge app={entitlement.applicationName} size={22} variant="subtle" />}
          title={entitlement.name}
          subtitle={entitlement.applicationName}
          onOpen={() => router.push(`/iga/directory/entitlements/${entitlement.id}`)}
          openLabel={`Open ${entitlement.name}`}
          openTitle="Open Entitlement"
          facts={[{ label: 'Risk Score', value: <RiskScoreChip score={entitlement.risk} />, wide: true }]}
        >
          <div>
            <p className="text-caption text-text-tertiary">In the Catalog Now</p>
            <p className="mt-1 line-clamp-3 text-body-sm text-text-primary">{entitlement.description}</p>
          </div>
        </HoverCard>
      }
    />
  );
}
