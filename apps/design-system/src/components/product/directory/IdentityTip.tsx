'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Avatar, HoverCard, InfoTip, StatusChip } from '@ds/components';
import type { SeedUserIdentity } from '@/data/seed';
import { IDENTITY_STATUS } from './identityStatus';

/**
 * Who the account belongs to, one hover away.
 *
 * The row already names the identity; this answers the follow-up — *which* Emily
 * Davis, and is she someone whose access should worry me — without leaving the
 * account. The card carries its own link out, so reading and navigating stay
 * separate decisions.
 */
export function IdentityTip({
  identity,
  onOpen,
  openable = true,
  insideControl = false,
}: {
  identity: SeedUserIdentity;
  /** Replaces the default link to the identity page — for surfaces whose page is not built yet. */
  onOpen?: () => void;
  /** False when the person has no identity page (not in the directory): the card has no link out. */
  openable?: boolean;
  /** Inside a row that is itself a control, such as a menu option. */
  insideControl?: boolean;
}) {
  const router = useRouter();
  const status = IDENTITY_STATUS[identity.status];
  return (
    <InfoTip
      label={`Details for ${identity.name}`}
      insideControl={insideControl}
      content={
        <HoverCard
          leading={<Avatar name={identity.name} size="md" kind="person" />}
          title={identity.name}
          subtitle={identity.email}
          onOpen={openable ? (onOpen ?? (() => router.push(`/iga/directory/user-identities/${identity.id}`))) : undefined}
          openLabel={`Open ${identity.name}’s identity page`}
          openTitle="Open Identity Page"
          facts={[
            { label: 'Job Title', value: identity.jobTitle || '—' },
            { label: 'Department', value: identity.department || '—' },
            { label: 'Status', value: <StatusChip intent={status.intent} label={status.label} />, wide: true },
          ]}
        />
      }
    />
  );
}
