'use client';

import * as React from 'react';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import DoneAllOutlined from '@mui/icons-material/DoneAllOutlined';
import ClearAllOutlined from '@mui/icons-material/ClearAllOutlined';
import { Avatar, Button, Drawer, IdentityCell, Select, StatusChip, TextAction, type SelectOption } from '@ds/components';
import { setAccountIdentity } from '@/data/app-accounts-store';
import { listWorkforceIdentities, type AppAccountRow } from '@/data/directory';
import { potentialMatches, type IdentityMatch } from '@/data/identity-matching';
import { setOrphanStatus } from '@/data/orphan-status';
import { accountAvatarKind } from './appResources';

/** Value of the "leave it unlinked" choice in a row's picker. */
const SKIP = '';

/**
 * Link several orphan accounts at once. Each selected account gets one row with its best
 * potential match already picked (email, then mailbox name, then the usual login spellings, from
 * `potentialMatches`), how sure that match is, and a picker to change it or leave the account
 * unlinked. Nothing links until Link is pressed, and only the rows with a user identity link.
 */
export function BulkLinkDrawer({
  open,
  accounts,
  onClose,
  onLinked,
}: {
  open: boolean;
  accounts: AppAccountRow[];
  onClose: () => void;
  /** Runs after the links are written, with how many accounts were linked. */
  onLinked: (count: number) => void;
}) {
  const workforce = React.useMemo(() => (open ? listWorkforceIdentities() : []), [open]);
  const matches = React.useMemo(() => {
    const m = new Map<string, IdentityMatch[]>();
    for (const a of accounts) m.set(a.id, potentialMatches({ accountName: a.accountName, email: a.email }, workforce));
    return m;
  }, [accounts, workforce]);

  // Each row starts on its best match; a row with none starts unlinked.
  const best = React.useCallback(() => {
    const next: Record<string, string> = {};
    for (const a of accounts) next[a.id] = matches.get(a.id)?.[0]?.identityId ?? SKIP;
    return next;
  }, [accounts, matches]);
  const [picks, setPicks] = React.useState<Record<string, string>>({});
  React.useEffect(() => {
    if (open) setPicks(best());
  }, [open, best]);

  const matched = accounts.filter((a) => (matches.get(a.id)?.length ?? 0) > 0).length;
  const linking = accounts.filter((a) => picks[a.id]).length;
  const byId = React.useMemo(() => new Map(workforce.map((w) => [w.id, w])), [workforce]);

  // The account's own matches first, then everyone else, so the likely owner is at the top.
  const optionsFor = (a: AppAccountRow): SelectOption[] => {
    const own = matches.get(a.id) ?? [];
    const ownIds = new Set(own.map((m) => m.identityId));
    return [
      { value: SKIP, label: 'Leave Unlinked' },
      ...own.flatMap((m) => {
        const u = byId.get(m.identityId);
        return u ? [{ value: u.id, label: `${u.name} (${m.confidence}%)`, description: `${u.email} · ${m.strategy} match`, icon: <Avatar name={u.name} size="sm" kind="person" /> }] : [];
      }),
      ...workforce.filter((u) => !ownIds.has(u.id)).map((u) => ({ value: u.id, label: u.name, description: u.email, icon: <Avatar name={u.name} size="sm" kind="person" /> })),
    ];
  };

  const noteFor = (a: AppAccountRow): React.ReactNode => {
    const pick = picks[a.id];
    if (!pick) return (matches.get(a.id)?.length ?? 0) > 0 ? 'Stays an orphan account' : 'No potential match found';
    const m = matches.get(a.id)?.find((x) => x.identityId === pick);
    const email = byId.get(pick)?.email ?? '';
    return m ? `${m.strategy} match · ${email}` : `Picked by hand · ${email}`;
  };

  const link = () => {
    let n = 0;
    for (const a of accounts) {
      const to = picks[a.id];
      if (!to) continue;
      setAccountIdentity(a.id, to);
      // An orphan that gets its owner is resolved, and stays on record as such.
      setOrphanStatus(a.id, 'resolved');
      n += 1;
    }
    onLinked(n);
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={760}
      icon={<PersonAddAltOutlined />}
      title={`Link User Identities (${accounts.length})`}
      subtitle="Each account starts on its best potential match. Change the user identity, or leave the account unlinked."
      footer={
        <div className="flex w-full items-center justify-between gap-3">
          <span className="text-body-sm text-text-secondary">
            {linking} of {accounts.length} will be linked
          </span>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" disabled={linking === 0} onClick={link}>
              {linking === 1 ? 'Link 1 Account' : `Link ${linking} Accounts`}
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-body-sm text-text-secondary">
            {matched === accounts.length
              ? `All ${accounts.length} accounts have a potential match.`
              : `${matched} of ${accounts.length} accounts have a potential match. The rest need a user identity picked by hand.`}
          </p>
          <div className="flex gap-4">
            <TextAction icon={<DoneAllOutlined />} onClick={() => setPicks(best())}>Use Best Matches</TextAction>
            <TextAction icon={<ClearAllOutlined />} onClick={() => setPicks(Object.fromEntries(accounts.map((a) => [a.id, SKIP])))}>Clear All</TextAction>
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border border-border">
          <div className="grid grid-cols-[minmax(0,1fr)_280px] gap-4 border-b border-border bg-surface-hover px-4 py-2.5 text-caption-strong text-text-secondary">
            <span>App Account</span>
            <span>User Identity</span>
          </div>
          <ul>
            {accounts.map((a) => {
              const top = matches.get(a.id)?.[0];
              return (
                <li key={a.id} className="grid grid-cols-[minmax(0,1fr)_280px] items-start gap-4 border-b border-border-subtle px-4 py-3 last:border-b-0">
                  <div className="min-w-0 pt-1">
                    <IdentityCell
                      name={a.accountName}
                      email={`${a.applicationName}${a.email ? ` · ${a.email}` : ''}`}
                      kind={accountAvatarKind(a)}
                      trailing={top ? undefined : <StatusChip intent="warning" dot={false} label="No Match" />}
                    />
                  </div>
                  <div className="flex min-w-0 flex-col gap-1">
                    <Select
                      ariaLabel={`User identity for ${a.accountName}`}
                      size="sm"
                      fullWidth
                      searchable
                      searchPlaceholder="Search user identities e.g. Priya Sharma"
                      placeholder="Select user identity"
                      options={optionsFor(a)}
                      value={picks[a.id] ?? SKIP}
                      onChange={(v) => setPicks((p) => ({ ...p, [a.id]: v }))}
                    />
                    <span className="truncate text-caption text-text-secondary">{noteFor(a)}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </Drawer>
  );
}

export default BulkLinkDrawer;
