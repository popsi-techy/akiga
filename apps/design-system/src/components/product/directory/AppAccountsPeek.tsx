'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import ManageAccountsOutlined from '@mui/icons-material/ManageAccountsOutlined';
import { ViewDetailsButton, Button, EmptyState, IdentityCell, PeekPanel, PeekSlot, type Column } from '@ds/components';
import { EntityAvatar } from './EntityAvatar';
import { RelationTable } from './DetailShell';
import { AccountDetailsBody } from './AccountDetailsBody';
import { accountAvatarKind, ApplicationCell } from './appResources';
import type { AppAccountRow } from '@/data/directory';

/**
 * Related app accounts, with the account's summary opening beside the table.
 *
 * Chosen over a hover card and an overlay drawer after trying all three: the
 * panel takes width from the table rather than covering it, so the list stays
 * visible and clickable — pick the next row and the panel simply swaps. A hover
 * card was too transient to read from and its link was pointer-only; an overlay
 * drawer had more room but made the table inert while open.
 */
export function AppAccountsPeek({ accounts }: { accounts: AppAccountRow[] }) {
  const router = useRouter();
  const [peek, setPeek] = React.useState<AppAccountRow | null>(null);

  const columns: Column<AppAccountRow>[] = [
    {
      id: 'name',
      header: 'Account',
      sortable: true,
      wrap: true,
      value: (r) => r.accountName,
      render: (r) => <IdentityCell name={r.accountName} email={r.email} kind={accountAvatarKind(r)} />,
    },
    {
      id: 'application',
      header: 'Application',
      sortable: true,
      value: (r) => r.applicationName,
      render: (r) => <ApplicationCell id={r.applicationId} name={r.applicationName} />,
    },
    {
      // The same thing the row click does, but visible rather than discovered —
      // and a real button, so the panel is reachable from the keyboard.
      id: 'details',
      header: 'Actions',
      width: 88,
      align: 'right',
      value: () => '',
      render: (r) => (
        <div className="flex justify-end">
          <ViewDetailsButton label={`View details for ${r.accountName}`} onClick={() => setPeek(r)} />
        </div>
      ),
    },
  ];

  return (
    <div className="flex h-full min-h-0">
      <div className="min-w-0 flex-1">
        {accounts.length === 0 ? (
          // Nothing holds it: a centred empty page, as on an identity's App Accounts tab,
          // instead of column headers over an empty table.
          <div className="grid h-full place-items-center">
            <EmptyState
              size="md"
              icon={<ManageAccountsOutlined />}
              title="No App Accounts"
              description="No app accounts currently hold this entitlement."
            />
          </div>
        ) : (
          <RelationTable
            columns={columns}
            rows={accounts}
            onRowClick={(r) => setPeek(r)}
            emptyTitle="No App Accounts"
            emptyMessage="No app accounts currently hold this entitlement."
          />
        )}
      </div>

      <PeekSlot open={peek !== null}>
        {peek && (
          <PeekPanel
            // Same mark as the row it opened from, so the panel is visibly about
            // that row rather than about "an account".
            avatar={<EntityAvatar kind="account" name={peek.accountName} size="panel" person={accountAvatarKind(peek) === 'person'} />}
            title={peek.accountName}
            subtitle="This account’s identity and access"
            onClose={() => setPeek(null)}
            footer={
              <Button
                variant="secondary"
                fullWidth
                startIcon={<OpenInNewOutlined sx={{ fontSize: 18 }} />}
                onClick={() => router.push(`/iga/directory/app-accounts/${peek.id}`)}
              >
                Open Account Page
              </Button>
            }
          >
            {/* `bare`: the panel is already the box. */}
            <AccountDetailsBody account={peek} surface="bare" />
          </PeekPanel>
        )}
      </PeekSlot>
    </div>
  );
}
