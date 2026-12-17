'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import TroubleshootOutlined from '@mui/icons-material/TroubleshootOutlined';
import { Button, DirectoryListPage, InfoBanner, useToast, type Column } from '@ds/components';
import { RunMiningDrawer } from '@/components/product/role-mining/RunMiningDrawer';
import { ScopeCell, scopeLabel } from '@/components/product/role-mining/miningParts';
import { listMiningRuns, miningResult, roleMiningEnabled, startMiningRun, type MiningRun } from '@/data/role-mining';
import { formatDateTime } from '@/lib/datetime';

type Row = MiningRun & { roles: number; pending: number; covered: number; people: number; outliers: number };

/** Every mining run: what it looked at, what it found, and what still waits for a decision. */
export default function RoleMiningPage() {
  const router = useRouter();
  const toast = useToast();
  const [rows, setRows] = React.useState<Row[]>([]);
  const [enabled, setEnabled] = React.useState(true);
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => {
    setEnabled(roleMiningEnabled());
    setRows(
      listMiningRuns().map((run) => {
        const r = miningResult(run);
        return { ...run, roles: r.suggestions.length, pending: r.suggestions.filter((s) => s.status === 'pending').length, covered: r.covered, people: r.people, outliers: r.outliers.length };
      }),
    );
  }, []);

  const columns: Column<Row>[] = [
    { id: 'scope', header: 'Applications', sortable: true, width: 260, value: (r) => scopeLabel(r), render: (r) => <ScopeCell run={r} /> },
    { id: 'ran', header: 'Run Date', sortable: true, width: 190, value: (r) => r.ranAt, render: (r) => <span className="text-text-secondary">{formatDateTime(r.ranAt)}</span> },
    { id: 'by', header: 'Run By', sortable: true, width: 150, value: (r) => r.ranBy, render: (r) => <span className="text-text-secondary">{r.ranBy}</span> },
    { id: 'roles', header: 'Suggested Roles', sortable: true, align: 'right', width: 160, value: (r) => r.roles },
    { id: 'pending', header: 'Pending', sortable: true, align: 'right', width: 110, value: (r) => r.pending },
    { id: 'covered', header: 'Identities Covered', sortable: true, align: 'right', width: 175, value: (r) => r.covered / r.people, render: (r) => <span className="tabular-nums">{`${r.covered} of ${r.people}`}</span> },
    { id: 'outliers', header: 'Outliers', sortable: true, align: 'right', width: 110, value: (r) => r.outliers },
  ];

  return (
    <>
      <DirectoryListPage<Row>
        title="Role Mining"
        description="Find people who have the same access, and turn it into a role."
        searchPlaceholder="Search by application e.g. Salesforce"
        layout="fixed"
        columns={columns}
        rows={rows}
        matches={(r, q) => scopeLabel(r).toLowerCase().includes(q)}
        filterGroups={[
          {
            id: 'pending',
            label: 'Pending Roles',
            options: [
              { id: 'yes', label: 'Has Pending Roles' },
              { id: 'no', label: 'Nothing Pending' },
            ],
          },
        ]}
        filterMatches={(r, sel) => !sel.pending?.length || sel.pending.includes(r.pending ? 'yes' : 'no')}
        onOpen={(id) => router.push(`/iga/role-mining/${id}`)}
        emptyTitle="No Mining Runs"
        emptyMessage="No run matches this search or filter."
        summary={
          enabled ? undefined : (
            <InfoBanner
              tone="warning"
              title="Role Mining Is Off"
              description="Past results stay here. Turn it on in System Settings to run it again."
              actionLabel="Open Settings"
              onAction={() => router.push('/iga/configurations/role-mining')}
            />
          )
        }
        actions={
          <Button startIcon={<TroubleshootOutlined />} disabled={!enabled} onClick={() => setOpen(true)}>
            Run Role Mining
          </Button>
        }
      />
      {open ? (
        <RunMiningDrawer
          onClose={() => setOpen(false)}
          onRun={(applicationIds, criteria) => {
            const run = startMiningRun(applicationIds, criteria);
            const found = miningResult(run).suggestions.length;
            if (found) toast.success(`Role mining found ${found} ${found === 1 ? 'role' : 'roles'}.`);
            else toast.info('Role mining found no roles.');
            router.push(`/iga/role-mining/${run.id}`);
          }}
        />
      ) : null}
    </>
  );
}
