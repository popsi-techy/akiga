'use client';

import * as React from 'react';
import AssignmentIndOutlined from '@mui/icons-material/AssignmentIndOutlined';
import HourglassEmptyOutlined from '@mui/icons-material/HourglassEmptyOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import SyncOutlined from '@mui/icons-material/SyncOutlined';
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';
import { Button, DataTable, Drawer, Input, StatTile, StatusChip, useToast, type Column } from '@ds/components';
import { syncLicenses, type LicenseAssignment, type LicenseUsage, type LicensedApplication } from '@/data/license-governance';
import { formatDateTime } from '@/lib/datetime';
import { HolderCell, NameButton, UsageCell, lastSignIn } from './licenseParts';

const LICENSE_STATUS = {
  active: { intent: 'success', label: 'Active' },
  suspended: { intent: 'danger', label: 'Suspended' },
} as const;

/** What the application has bought and how much of it is in use. A license opens the people who hold it. */
export function LicensesTab({
  app,
  onChanged,
  onShowCandidates,
}: {
  app: LicensedApplication;
  onChanged: () => void;
  onShowCandidates: (status: 'pending' | 'reclaimed') => void;
}) {
  const toast = useToast();
  const [syncing, setSyncing] = React.useState(false);
  const timer = React.useRef<number>();
  React.useEffect(() => () => window.clearTimeout(timer.current), []);

  const sync = () => {
    setSyncing(true);
    timer.current = window.setTimeout(() => {
      syncLicenses(app.id);
      setSyncing(false);
      onChanged();
      toast.success('Licenses synced.');
    }, 1200);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-4 grid shrink-0 grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Total Licenses" value={app.total} icon={<WorkspacePremiumOutlined />} tone="info" />
        <StatTile label="Assigned" value={app.assigned} icon={<AssignmentIndOutlined />} tone="info" />
        <StatTile
          label="Pending Reclaim"
          value={app.pending}
          icon={<HourglassEmptyOutlined />}
          tone="warning"
          onClick={() => onShowCandidates('pending')}
        />
        <StatTile
          label="Reclaimed"
          value={app.reclaimed}
          icon={<TaskAltOutlined />}
          tone="success"
          onClick={() => onShowCandidates('reclaimed')}
        />
      </div>

      <LicenseList app={app}>
        <Button
          variant="secondary"
          startIcon={<SyncOutlined className={syncing ? 'animate-spin' : undefined} />}
          disabled={syncing}
          onClick={sync}
        >
          {syncing ? 'Syncing' : 'Sync'}
        </Button>
      </LicenseList>
    </div>
  );
}

/**
 * The application's licenses as a searchable list, each opening the people who hold it. License
 * Governance and the application's own page both show it. `children` are the toolbar's actions.
 */
export function LicenseList({ app, children }: { app: LicensedApplication; children?: React.ReactNode }) {
  const [query, setQuery] = React.useState('');
  const [openId, setOpenId] = React.useState<string | null>(null);

  const q = query.trim().toLowerCase();
  const rows = app.licenses.filter((l) => !q || l.name.toLowerCase().includes(q));
  const open = app.licenses.find((l) => l.id === openId);

  const columns: Column<LicenseUsage>[] = [
    {
      id: 'name',
      header: 'License',
      width: 250,
      sortable: true,
      value: (l) => l.name,
      render: (l) => <NameButton name={l.name} description={l.description} onClick={() => setOpenId(l.id)} />,
    },
    { id: 'total', header: 'Total', sortable: true, align: 'right', width: 100, value: (l) => l.total },
    { id: 'available', header: 'Available', sortable: true, align: 'right', width: 120, value: (l) => l.available },
    {
      id: 'assigned',
      header: 'Assigned',
      sortable: true,
      width: 200,
      value: (l) => l.assigned / l.total,
      render: (l) => <UsageCell assigned={l.assigned} total={l.total} label={l.name} />,
    },
    { id: 'pending', header: 'Pending Reclaim', sortable: true, align: 'right', width: 160, value: (l) => l.pending },
    {
      id: 'status',
      header: 'Status',
      sortable: true,
      width: 140,
      value: (l) => l.status,
      render: (l) => <StatusChip intent={LICENSE_STATUS[l.status].intent} label={LICENSE_STATUS[l.status].label} />,
    },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
        <div className="min-w-[200px] max-w-sm flex-1">
          <Input
            aria-label="Search licenses"
            placeholder={`Search by name e.g. ${app.licenses[0]?.name ?? 'Business Plus'}`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          />
        </div>
        <span className="ml-auto text-caption text-text-secondary">Last synced {formatDateTime(app.lastSyncedAt)}</span>
        {children}
      </div>

      <div className="min-h-[280px] flex-1">
        <DataTable<LicenseUsage>
          columns={columns}
          rows={rows}
          fillHeight
          emptyTitle="No Matching Licenses"
          emptyMessage="Nothing matches this search. Clear it to see every license."
        />
      </div>

      {open ? <HoldersDrawer license={open} onClose={() => setOpenId(null)} /> : null}
    </div>
  );
}

function HoldersDrawer({ license, onClose }: { license: LicenseUsage; onClose: () => void }) {
  const [query, setQuery] = React.useState('');
  const q = query.trim().toLowerCase();
  const rows = license.holders.filter((h) => !q || `${h.holder} ${h.email}`.toLowerCase().includes(q));
  const columns: Column<LicenseAssignment>[] = [
    { id: 'user', header: 'User', sortable: true, value: (h) => h.holder, render: (h) => <HolderCell holder={h} showState /> },
    {
      id: 'signin',
      header: 'Last Sign-In',
      sortable: true,
      width: 160,
      value: (h) => h.lastSignInAt ?? '',
      render: (h) => <span className="text-text-secondary">{lastSignIn(h)}</span>,
    },
  ];
  return (
    <Drawer
      open
      onClose={onClose}
      width={640}
      icon={<WorkspacePremiumOutlined />}
      title="View License Holders"
      subtitle={`See who holds ${license.name} and when they last signed in.`}
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <Input
        aria-label="Search license holders"
        placeholder="Search by name or email e.g. Bob Smith"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
      />
      <DataTable<LicenseAssignment>
        columns={columns}
        rows={rows}
        emptyTitle={q ? 'No Matching Users' : 'No License Holders'}
        emptyMessage={q ? 'Nothing matches this search. Clear it to see everyone.' : 'This license is not assigned to anyone.'}
      />
    </Drawer>
  );
}
