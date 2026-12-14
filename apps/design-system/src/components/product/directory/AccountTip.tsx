'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Avatar, HoverCard, InfoTip } from '@ds/components';
import { RiskScoreChip } from './RiskScoreChip';

export interface AccountTipData {
  id: string;
  accountName: string;
  email: string;
  applicationName: string;
  /** The user identity the account is linked to, if any. */
  identity: { name: string; email: string } | null;
  risk: number;
}

/**
 * An app account, one hover away — the sibling of `EntitlementTip` and `IdentityTip`.
 *
 * Answers the follow-up a sync list raises about an account: whose is it, and how risky.
 * The card carries its own link out, so reading and navigating stay separate decisions.
 */
export function AccountTip({ account }: { account: AccountTipData }) {
  const router = useRouter();
  return (
    <InfoTip
      label={`Details for ${account.accountName}`}
      content={
        <HoverCard
          title={account.accountName}
          subtitle={account.email || account.applicationName}
          onOpen={() => router.push(`/iga/directory/app-accounts/${account.id}`)}
          openLabel={`Open ${account.accountName}`}
          openTitle="Open App Account"
          facts={[{ label: 'Risk Score', value: <RiskScoreChip score={account.risk} />, wide: true }]}
        >
          <div>
            <p className="text-caption text-text-tertiary">Linked User Identity</p>
            {account.identity ? (
              <div className="mt-1 flex items-center gap-2">
                <Avatar name={account.identity.name} size="s" kind="person" />
                <span className="min-w-0">
                  <span className="block truncate text-body-sm-strong text-text-primary">{account.identity.name}</span>
                  <span className="block truncate text-caption text-text-tertiary">{account.identity.email}</span>
                </span>
              </div>
            ) : (
              <p className="mt-1 text-body-sm text-text-secondary">Not linked to a user identity</p>
            )}
          </div>
        </HoverCard>
      }
    />
  );
}
