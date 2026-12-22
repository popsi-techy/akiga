'use client';

import * as React from 'react';
import Link from 'next/link';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import LinkOffOutlined from '@mui/icons-material/LinkOffOutlined';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import PersonSearchOutlined from '@mui/icons-material/PersonSearchOutlined';
import { Avatar, Dialog, StatusChip, TableSelectDrawer, TextAction, Tooltip, useToast, type TableSelectRow, type TableSelectView, InfoTip } from '@ds/components';
import { setAccountIdentity } from '@/data/app-accounts-store';
import { getUserIdentity, listAppAccounts, listWorkforceIdentities } from '@/data/directory';
import { potentialMatches } from '@/data/identity-matching';
import { setOrphanStatus } from '@/data/orphan-status';

/** What linking needs to know about an account. */
export interface LinkableAccount {
  id: string;
  accountName: string;
  identityId: string | null;
}

/**
 * The two views of every Link User Identity drawer: Potential Matches first (the likely owners,
 * with how sure and what matched), then All User Identities. Shared so that linking from an
 * account list and linking while accepting an inbound account read and match the same way.
 */
export function userIdentityLinkViews(
  account: { accountName: string; email: string },
  workforce: { id: string; name: string; email: string; jobTitle?: string; department?: string }[],
): { rows: TableSelectRow[]; views: TableSelectView[] } {
  const rows: TableSelectRow[] = workforce.map((u) => ({
    id: u.id,
    name: u.name,
    description: u.email,
    data: { jobTitle: u.jobTitle || '—', department: u.department || '—' },
  }));
  const matchRows: TableSelectRow[] = potentialMatches(account, workforce).flatMap((m) => {
    const u = workforce.find((w) => w.id === m.identityId);
    return u ? [{ id: u.id, name: u.name, description: u.email, data: { confidence: m.confidence, strategy: m.strategy } }] : [];
  });
  return {
    rows,
    views: [
      {
        id: 'matches',
        label: 'Potential Matches',
        rows: matchRows,
        extraColumns: [
          {
            id: 'confidence',
            header: 'Confidence',
            width: 140,
            render: (r) => <StatusChip intent="neutral" dot={false} label={`${r.data?.confidence}%`} />,
          },
          { id: 'strategy', header: 'Matched On', width: 200 },
        ],
        emptyTitle: 'No Potential Matches',
        emptyIcon: <PersonSearchOutlined />,
        emptyMessage: "No user identity matches this account's email or username. Pick one from All User Identities.",
      },
      {
        id: 'all',
        label: 'All User Identities',
        rows,
        extraColumns: [
          { id: 'jobTitle', header: 'Job Title', width: 180 },
          { id: 'department', header: 'Department', width: 150 },
        ],
      },
    ],
  };
}

/**
 * Linking an app account to its owner: one workforce user identity, chosen from a table in a
 * drawer. An account has at most one owner, so the table selects one row and linking replaces
 * whoever held it; unlinking (asked first) leaves the account an orphan.
 *
 * One hook so every place an account is shown — the App Accounts and Orphan Accounts lists, an
 * application's accounts tab, the account's own page — links the same way.
 */
export function useLinkUserIdentity(onChanged: () => void) {
  const toast = useToast();
  const [linking, setLinking] = React.useState<LinkableAccount | null>(null);
  const [unlinking, setUnlinking] = React.useState<LinkableAccount | null>(null);
  const workforce = React.useMemo(() => (linking ? listWorkforceIdentities() : []), [linking]);
  // The likely owners first: identities whose email or name match the account's.
  const linkViews = React.useMemo(() => {
    if (!linking) return { rows: [], views: [] };
    const email = listAppAccounts().find((a) => a.id === linking.id)?.email ?? '';
    return userIdentityLinkViews({ accountName: linking.accountName, email }, workforce);
  }, [linking, workforce]);
  const linkTo = (next: string | undefined) => {
    const account = linking;
    setLinking(null);
    if (!account || !next || next === account.identityId) return;
    setAccountIdentity(account.id, next);
    // An orphan that gets its owner is resolved, and stays on record as such.
    if (!account.identityId) setOrphanStatus(account.id, 'resolved');
    toast.success(`${account.accountName} linked to ${getUserIdentity(next)?.name ?? 'the user identity'}.`);
    onChanged();
  };
  const ownerName = (a: LinkableAccount | null) => (a?.identityId ? getUserIdentity(a.identityId)?.name ?? 'its owner' : '');

  const element = (
    <>
      <TableSelectDrawer
        open={linking !== null}
        onClose={() => setLinking(null)}
        title={linking?.identityId ? 'Change User Identity' : 'Link User Identity'}
        subtitle={linking ? `Choose the user identity that owns ${linking.accountName}. An account belongs to one user identity.` : undefined}
        icon={<PersonAddAltOutlined />}
        nameHeader="User Identity"
        descriptionHeader="Email"
        descriptionPlacement="below-name"
        entity="user identity"
        entityPlural="user identities"
        avatarKind="person"
        showRisk={false}
        selectionMode="single"
        confirmLabel={linking?.identityId ? 'Change User Identity' : 'Link'}
        rows={linkViews.rows}
        views={linkViews.views}
        selectedIds={linking?.identityId ? [linking.identityId] : []}
        // One click links: each row carries Link, so there is nothing to select and confirm.
        directPick
        rowActions={(r) =>
          r.id === linking?.identityId ? (
            <span className="text-body-sm text-text-tertiary">Linked</span>
          ) : (
            <TextAction icon={<LinkOutlined />} ariaLabel={`Link ${linking?.accountName} to ${r.name}`} onClick={() => linkTo(r.id)}>
              Link
            </TextAction>
          )
        }
        onApply={(ids) => linkTo(ids[0])}
        emptyTitle="No User Identities"
        emptyMessage="There is no internal identity to link this account to yet."
      />
      <Dialog
        open={unlinking !== null}
        onClose={() => setUnlinking(null)}
        title={`Unlink ${unlinking?.accountName} from ${ownerName(unlinking)}?`}
        confirmLabel="Unlink"
        tone="danger"
        onConfirm={() => {
          const account = unlinking;
          setUnlinking(null);
          if (!account) return;
          setAccountIdentity(account.id, null);
          setOrphanStatus(account.id, 'orphan');
          toast.success(`${account.accountName} unlinked. It is now an orphan account.`);
          onChanged();
        }}
      >
        The account keeps its access but is linked to no identity, so it becomes an orphan account until it is linked again.
      </Dialog>
    </>
  );

  return { link: setLinking, unlink: setUnlinking, element };
}

/**
 * The account's owner in its page header: a label segment and the value, as one bordered
 * field — the linked user identity with Unlink, or "Not linked" with Link.
 */
export function LinkedIdentityField({
  account,
  onLink,
  onUnlink,
}: {
  account: LinkableAccount;
  onLink: () => void;
  onUnlink: () => void;
}) {
  const owner = account.identityId ? getUserIdentity(account.identityId) : undefined;
  const iconButton = (label: string, icon: React.ReactNode, onClick: () => void) => (
    <Tooltip title={label}>
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-icon transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
      >
        {icon}
      </button>
    </Tooltip>
  );
  return (
    <div className="flex h-9 max-w-[360px] items-stretch overflow-hidden rounded-md border border-border bg-surface">
      <span className="flex shrink-0 items-center gap-1.5 border-r border-border bg-subtle px-3 text-body-sm text-text-secondary">
        User Identity
        <InfoTip content="The internal identity that owns this account. An account belongs to one user identity; without one it is an orphan account." label="About the linked user identity" />
      </span>
      <span className="flex min-w-0 flex-1 items-center gap-2 pl-3 pr-1.5">
        {owner ? (
          <>
            <Avatar name={owner.name} initials={owner.name.charAt(0).toUpperCase()} size="xs" kind="person" />
            <Link
              href={`/iga/directory/user-identities/${owner.id}`}
              className="min-w-0 flex-1 truncate text-body-sm-medium text-text-primary hover:underline"
              title={owner.email}
            >
              {owner.name}
            </Link>
            {iconButton('Unlink User Identity', <LinkOffOutlined sx={{ fontSize: 18 }} />, onUnlink)}
          </>
        ) : (
          <>
            <span className="min-w-0 flex-1 truncate text-body-sm-medium text-warning">Not linked</span>
            {iconButton('Link User Identity', <PersonAddAltOutlined sx={{ fontSize: 18 }} />, onLink)}
          </>
        )}
      </span>
    </div>
  );
}
