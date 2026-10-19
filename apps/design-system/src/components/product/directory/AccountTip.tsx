'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import { Avatar, Tooltip } from '@ds/components';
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
  return (
    <Tooltip variant="card" placement="top" title={<AccountCard account={account} />}>
      {/* A `span`, not a button: it sits inside rows that may themselves be clickable. */}
      <span
        tabIndex={0}
        aria-label={`Details for ${account.accountName}`}
        onClick={(e) => e.stopPropagation()}
        className="inline-grid shrink-0 cursor-help place-items-center rounded-full align-middle text-icon-subtle transition-colors hover:text-icon focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
      >
        <InfoOutlined sx={{ fontSize: 14 }} />
      </span>
    </Tooltip>
  );
}

function AccountCard({ account }: { account: AccountTipData }) {
  const router = useRouter();
  return (
    <div className="w-[288px] text-left">
      <div className="flex items-start gap-2.5 px-3.5 pb-3 pt-3.5">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-h5 leading-tight text-text-primary">{account.accountName}</span>
          <span className="block truncate text-caption text-text-tertiary">{account.email || account.applicationName}</span>
        </span>
        <button
          type="button"
          onClick={() => router.push(`/iga/directory/app-accounts/${account.id}`)}
          aria-label={`Open ${account.accountName}`}
          title="Open app account"
          className="-mr-1 shrink-0 rounded-md p-1 text-icon transition-colors hover:bg-surface-hover hover:text-text-brand"
        >
          <OpenInNewOutlined sx={{ fontSize: 16 }} />
        </button>
      </div>
      <div className="space-y-2.5 border-t border-border-subtle px-3.5 py-3">
        <div>
          <p className="text-caption text-text-tertiary">Linked user identity</p>
          {account.identity ? (
            <div className="mt-1.5 flex items-center gap-2">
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
        <div className="flex items-center gap-2">
          <span className="text-caption text-text-tertiary">Risk score</span>
          <RiskScoreChip score={account.risk} />
        </div>
      </div>
    </div>
  );
}
