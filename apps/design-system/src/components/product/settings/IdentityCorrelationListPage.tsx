'use client';

import * as React from 'react';
import AddOutlined from '@mui/icons-material/AddOutlined';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import PeopleOutlined from '@mui/icons-material/PeopleOutlined';
import PersonOffOutlined from '@mui/icons-material/PersonOffOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import { Button, Dialog, DirectoryListPage, OverflowChips, RowActions, StatTile, StatusChip, type Column, type FilterGroup, type FilterSelection, useToast } from '@ds/components';
import { listAppAccounts, listApplications, listCataloguedApplications } from '@/data/directory';
import {
  correlationModeLabel,
  correlationStrategyLabel,
  deleteCorrelationConfig,
  listCorrelationConfigs,
  type CorrelationConfig,
} from '@/data/identity-correlation';
import { getSystemSettingsSection } from '@/data/system-settings-catalog';
import { EntityAvatar } from '@/components/product/directory';
import { IdentityCorrelationDrawer } from './IdentityCorrelationForm';
import { SettingsDenied, SettingsLoading, useAdminSettings, useSettingsCrumbs } from './SettingsChrome';

const SECTION = getSystemSettingsSection('identity-correlation')!;

function applicationOf(id: string, apps: { id: string; name: string; appType?: string }[]) {
  return apps.find((a) => a.id === id);
}

export function IdentityCorrelationListPage() {
  useSettingsCrumbs(SECTION.title);
  const allowed = useAdminSettings();
  const toast = useToast();
  const [rows, setRows] = React.useState<CorrelationConfig[] | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<CorrelationConfig | null>(null);
  const [editor, setEditor] = React.useState<string | 'new' | null>(null);
  const [apps, setApps] = React.useState(listCataloguedApplications);
  const accounts = React.useMemo(() => listAppAccounts(), []);

  const refresh = React.useCallback(() => setRows(listCorrelationConfigs()), []);
  React.useEffect(() => {
    refresh();
    setApps(listApplications());
  }, [refresh]);

  if (!allowed) return <SettingsDenied />;
  if (!rows) {
    return <SettingsLoading />;
  }

  const correlated = accounts.filter((a) => !a.orphan).length;
  const orphans = accounts.filter((a) => a.orphan).length;
  const nameOf = (id: string) => applicationOf(id, apps)?.name ?? 'Unknown application';
  const typeOf = (id: string) => applicationOf(id, apps)?.appType;

  const filterGroups: FilterGroup[] = [
    {
      id: 'application',
      label: 'Application',
      optionHeader: 'Application',
      searchPlaceholder: 'Search by name e.g. Workday',
      options: [...new Map(rows.flatMap((r) => r.applicationIds).map((id) => [id, nameOf(id)])).entries()].map(
        ([id, label]) => ({
          id,
          label,
          icon: <EntityAvatar kind="application" name={label} appType={typeOf(id)} />,
        }),
      ),
    },
    {
      id: 'type',
      label: 'Matching mode',
      optionHeader: 'Matching mode',
      options: [
        { id: 'multi', label: 'Multi' },
        { id: 'chained', label: 'Chained' },
      ],
    },
  ];

  const columns: Column<CorrelationConfig>[] = [
    {
      id: 'name',
      header: 'Rule',
      sortable: true,
      value: (r) => r.name,
      render: (r) => <span className="truncate text-body-sm-strong text-text-primary">{r.name}</span>,
    },
    {
      // A rule is shared: one rule, any number of applications using it.
      id: 'application',
      header: 'Used by',
      sortable: true,
      wrap: true,
      value: (r) => r.applicationIds.length,
      render: (r) => (
        <OverflowChips
          items={r.applicationIds.map((id) => ({ id, name: nameOf(id) }))}
          max={2}
          emptyLabel="Not used yet"
        />
      ),
    },
    {
      id: 'type',
      header: 'Matching mode',
      sortable: true,
      width: 140,
      value: (r) => correlationModeLabel(r.matchingMode),
      render: (r) => (
        <StatusChip intent="neutral" dot={false} label={correlationModeLabel(r.matchingMode)} />
      ),
    },
    {
      id: 'confidence',
      header: 'Confidence',
      sortable: true,
      width: 120,
      value: (r) => r.confidenceThreshold,
      render: (r) => <span className="text-text-secondary">{r.confidenceThreshold}%</span>,
    },
    {
      id: 'strategies',
      header: 'Matchers',
      wrap: true,
      value: (r) => r.strategies.map((s) => correlationStrategyLabel(s.kind)).join(', '),
      render: (r) => (
        <OverflowChips
          items={r.strategies
            .filter((s) => s.enabled)
            .sort((a, b) => a.priority - b.priority)
            .map((s) => ({ id: s.id, name: correlationStrategyLabel(s.kind) }))}
          max={2}
          emptyLabel="None enabled"
        />
      ),
    },
    {
      id: 'autoLink',
      header: 'Auto-link',
      sortable: true,
      width: 110,
      value: (r) => (r.autoLink ? 'Yes' : 'No'),
      render: (r) => <span className="text-text-secondary">{r.autoLink ? 'Yes' : 'No'}</span>,
    },
    {
      id: 'manualOverride',
      header: 'Manual override',
      sortable: true,
      width: 140,
      value: (r) => (r.manualOverride ? 'Yes' : 'No'),
      render: (r) => <span className="text-text-secondary">{r.manualOverride ? 'Yes' : 'No'}</span>,
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      width: 88,
      wrap: true,
      render: (r) => (
        <RowActions
          onInfo={() => setEditor(r.id)}
          infoLabel={`Edit ${r.name}`}
          infoTooltip="Edit"
          onRemove={() => setDeleteTarget(r)}
          removeLabel={`Delete ${r.name}`}
          removeTooltip="Delete"
        />
      ),
    },
  ];

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1">
        <DirectoryListPage<CorrelationConfig>
          title={SECTION.title}
          description={SECTION.description}
          hideTitle
          hideFilter
          searchPlaceholder="Search by rule or app e.g. Workforce email match"
          columns={columns}
          rows={rows}
          layout="fixed"
          matches={(r, q) => {
            const name = r.applicationIds.map(nameOf).join(' ').toLowerCase();
            const matchers = r.strategies.map((s) => correlationStrategyLabel(s.kind).toLowerCase()).join(' ');
            return (
              r.name.toLowerCase().includes(q) || name.includes(q) || matchers.includes(q) || r.matchingMode.includes(q)
            );
          }}
          filterGroups={filterGroups}
          filterMatches={(r, sel: FilterSelection) =>
            (!sel.application?.length || r.applicationIds.some((id) => sel.application.includes(id))) &&
            (!sel.type?.length || sel.type.includes(r.matchingMode))
          }
          onOpen={(id) => setEditor(id)}
          emptyTitle="No correlation configurations"
          emptyMessage="Create one so discovered application accounts can be matched to identities."
          summary={
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatTile
                label="Configurations"
                value={rows.length}
                tone="brand"
                icon={<TuneOutlined />}
                hint="Rules on this page"
              />
              <StatTile
                label="App accounts"
                value={accounts.length}
                tone="info"
                icon={<PeopleOutlined />}
                hint="In the directory"
                href="/iga/directory/app-accounts"
              />
              <StatTile
                label="Correlated"
                value={correlated}
                tone="success"
                icon={<LinkOutlined />}
                hint="Linked to an identity"
                href="/iga/directory/app-accounts"
              />
              <StatTile
                label="Orphan accounts"
                value={orphans}
                tone="warning"
                icon={<PersonOffOutlined />}
                hint="No identity yet"
                href="/iga/directory/app-accounts"
              />
            </div>
          }
          actions={
            <Button startIcon={<AddOutlined />} onClick={() => setEditor('new')}>
              Create configuration
            </Button>
          }
        />
      </div>

      <Dialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        tone="danger"
        title={`Delete “${deleteTarget?.name ?? ''}”?`}
        confirmLabel="Delete"
        onConfirm={() => {
          if (!deleteTarget) return;
          const name = deleteTarget.name;
          deleteCorrelationConfig(deleteTarget.id);
          setDeleteTarget(null);
          refresh();
          toast.success(`“${name}” deleted.`);
        }}
      >
        Accounts already linked stay linked.{' '}
        {deleteTarget && deleteTarget.applicationIds.length > 0
          ? `${deleteTarget.applicationIds.map(nameOf).join(', ')} will stop matching new accounts automatically until ${
              deleteTarget.applicationIds.length === 1 ? 'it uses' : 'they use'
            } another rule.`
          : 'No application uses this rule.'}
      </Dialog>

      <IdentityCorrelationDrawer
        open={editor !== null}
        configId={editor === 'new' || editor === null ? null : editor}
        onClose={() => setEditor(null)}
        onSaved={refresh}
      />
    </div>
  );
}
