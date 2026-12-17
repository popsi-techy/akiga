'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import type { Column } from '@ds/components';
import { listTechnicalRoleRows, type RoleRow } from '@/data/directory';
import { EntityAvatar, RiskScoreChip } from '@/components/product/directory';
import { DirectoryListPage } from '@ds/components';
import { ImportMenuButton, useImportEntry } from '@/components/product/directory/ImportEntry';

export default function TechnicalRolesListPage() {
  const router = useRouter();
  // Read after mount: roles created here live in this browser.
  const [rows, setRows] = React.useState<RoleRow[]>([]);
  React.useEffect(() => setRows(listTechnicalRoleRows()), []);
  const importEntry = useImportEntry('technical-roles');
  const columns: Column<RoleRow>[] = [
    {
      id: 'name',
      header: 'Technical Role Name',
      sortable: true,
      value: (r) => r.name,
      render: (r) => (
        <div className="flex items-center gap-3">
          <EntityAvatar kind="technical-role" name={r.name} />
          <span className="text-body-sm-strong text-text-primary">{r.name}</span>
        </div>
      ),
    },
    { id: 'description', header: 'Description', value: (r) => r.description, render: (r) => <span className="text-text-secondary">{r.description}</span> },
    { id: 'risk', header: 'Risk Score', sortable: true, align: 'right', value: (r) => r.risk, render: (r) => <RiskScoreChip score={r.risk} /> },
  ];
  return (
    <>
    <DirectoryListPage<RoleRow>
      title="Technical Roles"
      description="Collections of entitlements used to simplify provisioning."
      searchPlaceholder="Search by name e.g. Change Approver"
      columns={columns}
      rows={rows}
      actions={<ImportMenuButton items={importEntry.menuItems} />}
      summary={importEntry.banner}
      matches={(r, q) => r.name.toLowerCase().includes(q) || r.description.toLowerCase().includes(q)}
      onOpen={(id) => router.push(`/iga/directory/technical-roles/${id}`)}
      emptyTitle="No Technical Roles Found"
      emptyMessage="No technical roles match your search."
    />
    {importEntry.modal}
    </>
  );
}
