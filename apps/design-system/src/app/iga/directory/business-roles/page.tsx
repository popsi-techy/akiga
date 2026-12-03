'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import type { Column } from '@ds/components';
import { listBusinessRoleRows, type RoleRow } from '@/data/directory';
import { EntityAvatar, RiskScoreChip } from '@/components/product/directory';
import { DirectoryListPage } from '@ds/components';
import { ImportMenuButton, useImportEntry } from '@/components/product/directory/ImportEntry';

export default function BusinessRolesListPage() {
  const router = useRouter();
  const importEntry = useImportEntry('business-roles');
  const columns: Column<RoleRow>[] = [
    {
      id: 'name',
      header: 'Business Role Name',
      sortable: true,
      value: (r) => r.name,
      render: (r) => (
        <div className="flex items-center gap-3">
          <EntityAvatar kind="business-role" name={r.name} />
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
      title="Business Roles"
      description="Business functions that bundle one or more technical roles."
      searchPlaceholder="Search by name e.g. Finance Analyst"
      columns={columns}
      rows={listBusinessRoleRows()}
      actions={<ImportMenuButton items={importEntry.menuItems} />}
      summary={importEntry.banner}
      matches={(r, q) => r.name.toLowerCase().includes(q) || r.description.toLowerCase().includes(q)}
      onOpen={(id) => router.push(`/iga/directory/business-roles/${id}`)}
      emptyTitle="No Business Roles Found"
      emptyMessage="No business roles match your search."
    />
    {importEntry.modal}
    </>
  );
}
