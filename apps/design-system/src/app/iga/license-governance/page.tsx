'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import AssignmentIndOutlined from '@mui/icons-material/AssignmentIndOutlined';
import HourglassEmptyOutlined from '@mui/icons-material/HourglassEmptyOutlined';
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';
import { DirectoryListPage, StatTile, type Column } from '@ds/components';
import { ApplicationAvatar } from '@/components/product/directory/appResources';
import { UsageCell } from '@/components/product/license/licenseParts';
import { listLicensedApplications, type LicensedApplication } from '@/data/license-governance';
import { formatDateTime } from '@/lib/datetime';

/** Every application with licenses: how many are in use, and how many could be taken back. */
export default function LicenseGovernancePage() {
  const router = useRouter();
  const [apps, setApps] = React.useState<LicensedApplication[]>([]);
  React.useEffect(() => setApps(listLicensedApplications()), []);
  const sum = (pick: (a: LicensedApplication) => number) => apps.reduce((n, a) => n + pick(a), 0);

  const columns: Column<LicensedApplication>[] = [
    {
      id: 'name',
      header: 'Application',
      width: 220,
      sortable: true,
      value: (a) => a.name,
      render: (a) => (
        <span className="flex min-w-0 items-center gap-2.5">
          <ApplicationAvatar id={a.id} name={a.name} />
          <span className="truncate text-body-sm-medium text-text-primary">{a.name}</span>
        </span>
      ),
    },
    { id: 'type', header: 'Application Type', sortable: true, width: 165, value: (a) => a.appType },
    {
      id: 'assigned',
      header: 'Assigned',
      sortable: true,
      width: 150,
      value: (a) => a.assigned / a.total,
      render: (a) => <UsageCell assigned={a.assigned} total={a.total} label={a.name} />,
    },
    { id: 'pending', header: 'Pending Reclaim', sortable: true, align: 'right', width: 165, value: (a) => a.pending },
    { id: 'reclaimed', header: 'Reclaimed', sortable: true, align: 'right', width: 130, value: (a) => a.reclaimed },
    {
      id: 'synced',
      header: 'Last Synced',
      sortable: true,
      width: 180,
      value: (a) => a.lastSyncedAt,
      render: (a) => <span className="text-text-secondary">{formatDateTime(a.lastSyncedAt)}</span>,
    },
  ];

  return (
    <DirectoryListPage<LicensedApplication>
      title="License Governance"
      description="Track license usage and reclaim licenses that nobody uses."
      hideTitle
      summary={
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile label="Total Licenses" value={sum((a) => a.total)} icon={<WorkspacePremiumOutlined />} tone="info" />
          <StatTile label="Assigned" value={sum((a) => a.assigned)} icon={<AssignmentIndOutlined />} tone="info" />
          <StatTile label="Pending Reclaim" value={sum((a) => a.pending)} icon={<HourglassEmptyOutlined />} tone="warning" />
          <StatTile label="Reclaimed" value={sum((a) => a.reclaimed)} icon={<TaskAltOutlined />} tone="success" />
        </div>
      }
      searchPlaceholder="Search by application e.g. Google Workspace"
      layout="fixed"
      columns={columns}
      rows={apps}
      matches={(a, q) => a.name.toLowerCase().includes(q) || a.appType.toLowerCase().includes(q)}
      filterGroups={[
        {
          id: 'reclaim',
          label: 'Pending Reclaim',
          options: [
            { id: 'yes', label: 'Has Licenses to Reclaim' },
            { id: 'no', label: 'Nothing to Reclaim' },
          ],
        },
      ]}
      filterMatches={(a, sel) => !sel.reclaim?.length || sel.reclaim.includes(a.pending > 0 ? 'yes' : 'no')}
      onOpen={(id) => router.push(`/iga/license-governance/${id}`)}
      emptyTitle="No Applications"
      emptyMessage="No application matches this search or filter."
    />
  );
}
