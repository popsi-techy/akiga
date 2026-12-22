'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Avatar, HoverCard, InfoTip, StatusChip } from '@ds/components';
import type { AppPolicy } from '@/data/policy-store';
import { formatDate } from '@/lib/datetime';
import { POLICY_STATUS } from './policyKind';

/**
 * A policy, one hover away: the sibling of `ApplicationTip`, so a policy named in a picker or panel
 * can be read about without leaving it. The card carries its own link to the policy.
 */
export function PolicyTip({
  policy,
  kindName,
  href,
  applicationCount,
}: {
  policy: AppPolicy;
  /** Title Case singular: "Provisioning Policy". */
  kindName: string;
  /** The policy's page. */
  href: string;
  /** Applications that follow it. */
  applicationCount: number;
}) {
  const router = useRouter();
  const status = POLICY_STATUS[policy.status];
  return (
    <InfoTip
      label={`Details for ${policy.name}`}
      content={
        <HoverCard
          leading={<Avatar name={policy.name} size="md" kind="entity" />}
          title={policy.name}
          subtitle={policy.isDefault ? `Default ${kindName}` : kindName}
          onOpen={() => router.push(href)}
          openLabel={`Open ${policy.name}`}
          openTitle={`Open ${kindName}`}
          facts={[
            { label: 'Status', value: <StatusChip intent={status.intent} label={status.label} /> },
            { label: 'Applications', value: <span className="tabular-nums">{applicationCount}</span> },
            { label: 'Last Updated', value: formatDate(policy.updatedAt) },
          ]}
        >
          {policy.description ? <p className="line-clamp-3 text-body-sm text-text-secondary">{policy.description}</p> : null}
        </HoverCard>
      }
    />
  );
}
