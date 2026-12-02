'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import PersonOutline from '@mui/icons-material/PersonOutline';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import {
  Button,
  DataTable,
  EmptyState,
  InfoRow,
  InfoRowGroup,
  Input,
  PeekPanel,
  PeekSlot,
  Tooltip,
  useToast,
} from '@ds/components';
import { useLinkUserIdentity } from './LinkUserIdentity';
import type { AppAccountRow, EntitlementRow } from '@/data/directory';
import { AddAppAccountDrawer, type AppAccountDraft } from './AddAppAccountDrawer';
import { ImportAccountsCsvModal } from './ImportAccountsCsvModal';
import {
  EntitlementStatusChip,
  accountAvatarKind,
  accountDraft,
  appAccountColumns,
  appEntitlementColumns,
  entitlementDraft,
  entitlementMeta,
} from './appResources';
import { AccountDetailsBody } from './AccountDetailsBody';
import { EntityAvatar } from './EntityAvatar';
import { RiskScoreChip } from './RiskScoreChip';
import { infoIcon } from './infoIcons';
import { formatDateTime } from '@/lib/datetime';
import { AddEntitlementDrawer } from './AddEntitlementDrawer';
import { EntitlementAddActions } from './EntitlementAddActions';
import { ImportEntitlementsCsvModal } from './ImportEntitlementsCsvModal';
import { ExportEntitlementsModal } from './ExportEntitlementsModal';

function InventoryToolbar({
  search,
  onSearch,
  placeholder,
  actions,
}: {
  search: string;
  onSearch: (value: string) => void;
  placeholder: string;
  actions: React.ReactNode;
}) {
  return (
    <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
      <div className="w-full max-w-sm">
        <Input
          placeholder={placeholder}
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
        />
      </div>
      <div className="ml-auto">{actions}</div>
    </div>
  );
}

export function ApplicationAccountsTab({
  applicationId,
  applicationName,
  accounts,
  onChanged,
  actions,
}: {
  applicationId: string;
  applicationName: string;
  accounts: AppAccountRow[];
  onChanged: () => void;
  /** Replaces the toolbar's Add App Account — the Application Resources tab passes Add Manually. */
  actions?: React.ReactNode;
}) {
  const router = useRouter();
  const toast = useToast();
  const [search, setSearch] = React.useState('');
  const [addOpen, setAddOpen] = React.useState(false);
  const [importOpen, setImportOpen] = React.useState(false);
  const [exportOpen, setExportOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<AppAccountDraft | undefined>(undefined);
  const openEdit = (r: AppAccountRow) => setEditing(accountDraft(r));
  // The row in the side panel, as on Owners: the table narrows and stays usable beside it.
  const [peek, setPeek] = React.useState<AppAccountRow | null>(null);
  // Linking changes the owner the side panel shows, so it closes and the list re-reads.
  const linking = useLinkUserIdentity(() => {
    setPeek(null);
    onChanged();
  });

  const q = search.trim().toLowerCase();
  const filtered = q
    ? accounts.filter(
        (r) =>
          r.accountName.toLowerCase().includes(q) ||
          r.email.toLowerCase().includes(q) ||
          (r.identityName?.toLowerCase().includes(q) ?? false),
      )
    : accounts;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Nothing yet: a centred empty page with the way to add, as on Owners — no search, no
          export, no empty table. */}
      {accounts.length === 0 ? (
        <div className="grid min-h-0 flex-1 place-items-center">
          <EmptyState
            size="md"
            icon={<PersonOutline />}
            title="No App Accounts"
            description="No accounts exist in this application yet."
            action={actions ?? <EntitlementAddActions noun="Account" onAdd={() => setAddOpen(true)} onImportCsv={() => setImportOpen(true)} />}
          />
        </div>
      ) : (
        <>
          <InventoryToolbar
            search={search}
            onSearch={setSearch}
            placeholder="Search by name e.g. priya.sharma"
            actions={
              actions ?? (
                <span className="flex items-center gap-2">
                  {/* Export what the table shows — its own icon button, left of the add split button. */}
                  <Tooltip title="Export">
                    <span className="inline-flex">
                      <Button variant="secondary" iconOnly aria-label="Export Accounts" onClick={() => setExportOpen(true)}>
                        <FileDownloadOutlined sx={{ fontSize: 18 }} />
                      </Button>
                    </span>
                  </Tooltip>
                  <EntitlementAddActions noun="Account" onAdd={() => setAddOpen(true)} onImportCsv={() => setImportOpen(true)} />
                </span>
              )
            }
          />
          <div className="flex min-h-0 flex-1 gap-5">
            <div className="min-h-0 min-w-0 flex-1">
              <DataTable<AppAccountRow>
                fillHeight
                layout="fixed"
                columns={appAccountColumns(openEdit, { onInfo: setPeek, onLink: linking.link, onUnlink: linking.unlink })}
                rows={filtered}
                onRowClick={setPeek}
                emptyTitle="No Matching Accounts"
                emptyMessage="No accounts match your search."
              />
            </div>
            <PeekSlot open={peek !== null}>
              {peek && (
                <PeekPanel
                  avatar={<EntityAvatar kind="account" name={peek.accountName} size="panel" person={accountAvatarKind(peek) === 'person'} />}
                  title={peek.accountName}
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
                  <AccountDetailsBody account={peek} surface="bare" />
                </PeekPanel>
              )}
            </PeekSlot>
          </div>
        </>
      )}
      {linking.element}
      <AddAppAccountDrawer
        open={addOpen}
        applicationId={applicationId}
        applicationName={applicationName}
        onClose={() => setAddOpen(false)}
        onCreated={() => {
          setAddOpen(false);
          onChanged();
          toast.success('App account created.');
        }}
      />
      <AddAppAccountDrawer
        open={editing !== undefined}
        applicationId={applicationId}
        applicationName={applicationName}
        editing={editing}
        onClose={() => setEditing(undefined)}
        onCreated={() => {
          setEditing(undefined);
          onChanged();
          toast.success('App account saved.');
        }}
      />
      <ImportAccountsCsvModal
        open={importOpen}
        applicationId={applicationId}
        applicationName={applicationName}
        onClose={() => setImportOpen(false)}
        onImported={(count) => {
          setImportOpen(false);
          onChanged();
          toast.success(`${count} account${count === 1 ? '' : 's'} imported.`);
        }}
      />
      <ExportEntitlementsModal open={exportOpen} onClose={() => setExportOpen(false)} total={filtered.length} noun="account" />
    </div>
  );
}

export function ApplicationEntitlementsTab({
  applicationId,
  entitlements,
  onChanged,
  actions,
}: {
  applicationId: string;
  entitlements: EntitlementRow[];
  onChanged: () => void;
  /** Replaces the toolbar's add actions — the Application Resources tab passes Add Manually. */
  actions?: React.ReactNode;
}) {
  const toast = useToast();
  const [search, setSearch] = React.useState('');
  const [addOpen, setAddOpen] = React.useState(false);
  const [importOpen, setImportOpen] = React.useState(false);
  const [exportOpen, setExportOpen] = React.useState(false);
  // Edit opens the same drawer, filled with the entitlement as it stands.
  const [editing, setEditing] = React.useState<React.ComponentProps<typeof AddEntitlementDrawer>['editing']>(undefined);
  const openEdit = (r: EntitlementRow) => setEditing(entitlementDraft(r));
  const [peek, setPeek] = React.useState<EntitlementRow | null>(null);

  const q = search.trim().toLowerCase();
  const filtered = q
    ? entitlements.filter(
        (r) => r.name.toLowerCase().includes(q) || r.description.toLowerCase().includes(q),
      )
    : entitlements;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Nothing yet: a centred empty page with the way to add, as on Owners — no search, no
          export, no empty table. */}
      {entitlements.length === 0 ? (
        <div className="grid min-h-0 flex-1 place-items-center">
          <EmptyState
            size="md"
            icon={<ShieldOutlined />}
            title="No Entitlements"
            description="This application exposes no entitlements yet."
            action={actions ?? <EntitlementAddActions onAdd={() => setAddOpen(true)} onImportCsv={() => setImportOpen(true)} />}
          />
        </div>
      ) : (
        <>
          <InventoryToolbar
            search={search}
            onSearch={setSearch}
            placeholder="Search by name e.g. Sales User"
            actions={
              actions ?? (
                <span className="flex items-center gap-2">
                  {/* Export what the table shows — its own icon button, left of the add split button. */}
                  <Tooltip title="Export">
                    <span className="inline-flex">
                      <Button variant="secondary" iconOnly aria-label="Export Entitlements" onClick={() => setExportOpen(true)}>
                        <FileDownloadOutlined sx={{ fontSize: 18 }} />
                      </Button>
                    </span>
                  </Tooltip>
                  <EntitlementAddActions onAdd={() => setAddOpen(true)} onImportCsv={() => setImportOpen(true)} />
                </span>
              )
            }
          />
          <div className="flex min-h-0 flex-1 gap-5">
            <div className="min-h-0 min-w-0 flex-1">
              <DataTable<EntitlementRow>
                fillHeight
                layout="fixed"
                columns={appEntitlementColumns(openEdit, { onInfo: setPeek })}
                rows={filtered}
                onRowClick={setPeek}
                emptyTitle="No Matching Entitlements"
                emptyMessage="No entitlements match your search."
              />
            </div>
            <PeekSlot open={peek !== null}>
              {peek && <EntitlementPeekPanel entitlement={peek} onClose={() => setPeek(null)} />}
            </PeekSlot>
          </div>
        </>
      )}
      <AddEntitlementDrawer
        open={addOpen}
        lockedApplicationId={applicationId}
        onClose={() => setAddOpen(false)}
        onCreated={() => {
          setAddOpen(false);
          onChanged();
          toast.success('Entitlement created.');
        }}
      />
      <AddEntitlementDrawer
        open={editing !== undefined}
        lockedApplicationId={applicationId}
        editing={editing}
        onClose={() => setEditing(undefined)}
        onCreated={() => {
          setEditing(undefined);
          onChanged();
          toast.success('Entitlement saved.');
        }}
      />
      <ExportEntitlementsModal open={exportOpen} onClose={() => setExportOpen(false)} total={filtered.length} />
      <ImportEntitlementsCsvModal
        open={importOpen}
        lockedApplicationId={applicationId}
        onClose={() => setImportOpen(false)}
        onImported={(count) => {
          setImportOpen(false);
          onChanged();
          toast.success(`${count} entitlement${count === 1 ? '' : 's'} imported.`);
        }}
      />
    </div>
  );
}

/** The entitlement in the side panel: its description, then the same facts as its row. */
/** The entitlement peek: its details beside a list or graph, with a way to its full page. */
export function EntitlementPeekPanel({ entitlement, onClose }: { entitlement: EntitlementRow; onClose: () => void }) {
  const router = useRouter();
  return (
    <PeekPanel
      avatar={<EntityAvatar kind="entitlement" name={entitlement.name} size="panel" />}
      title={entitlement.name}
      onClose={onClose}
      footer={
        <Button
          variant="secondary"
          fullWidth
          startIcon={<OpenInNewOutlined sx={{ fontSize: 18 }} />}
          onClick={() => router.push(`/iga/directory/entitlements/${entitlement.id}`)}
        >
          Open Entitlement Page
        </Button>
      }
    >
      <EntitlementDetails entitlement={entitlement} />
    </PeekPanel>
  );
}

function EntitlementDetails({ entitlement }: { entitlement: EntitlementRow }) {
  const meta = entitlementMeta(entitlement.id);
  return (
    <>
      {entitlement.description && (
        <p className="pt-3 text-body-sm text-text-secondary">{entitlement.description}</p>
      )}
      <div className="pt-3">
        <InfoRowGroup icons={false}>
          <InfoRow icon={infoIcon.type} label="Type" value={meta.type} />
          <InfoRow icon={infoIcon.risk} label="Risk Score" valueWrap value={<RiskScoreChip score={entitlement.risk} />} />
          <InfoRow icon={infoIcon.status} label="Status" valueWrap value={<EntitlementStatusChip active={meta.active} />} />
          <InfoRow icon={infoIcon.started} label="Last Modified" value={formatDateTime(meta.modifiedAt)} />
        </InfoRowGroup>
      </div>
    </>
  );
}
