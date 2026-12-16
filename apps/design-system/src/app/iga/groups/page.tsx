'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { DirectoryListPage, IdentityCell, StatusChip, TextAction, type Column, type FilterGroup } from '@ds/components';
import { ApplicationCell } from '@/components/product/directory/appResources';
import { IAM_GROUP_STATUS as STATUS, listIamGroups, type IamGroup, type IamGroupStatus } from '@/data/iam-groups';
import { formatDateTime } from '@/lib/datetime';

const uniq = <T,>(xs: T[]) => Array.from(new Set(xs));

/**
 * IAM Groups (Group Based Governance): groups in the identity provider that grant access to an
 * application discovered through it, and the accounts each one links. Mirrors the real product's
 * list (Group Name, Application, Status, Linked Accounts, Last Modified, Action).
 */
export default function IamGroupsPage() {
  const [rows, setRows] = React.useState<IamGroup[]>([]);
  React.useEffect(() => setRows(listIamGroups()), []);
  const router = useRouter();
  const href = (id: string) => `/iga/groups/${id}`;

  const filterGroups: FilterGroup[] = [
    {
      id: 'application',
      label: 'Application',
      options: uniq(rows.map((g) => g.applicationId)).map((id) => ({ id, label: rows.find((g) => g.applicationId === id)!.applicationName })),
    },
    {
      id: 'source',
      label: 'Identity Provider',
      options: uniq(rows.map((g) => g.sourceId)).map((id) => ({ id, label: rows.find((g) => g.sourceId === id)!.sourceName })),
    },
    { id: 'status', label: 'Status', options: (['active', 'inactive'] as IamGroupStatus[]).map((s) => ({ id: s, label: STATUS[s].label })) },
  ];

  const columns: Column<IamGroup>[] = [
    {
      id: 'name',
      header: 'Group Name',
      width: 300,
      sortable: true,
      value: (g) => g.name,
      render: (g) => <IdentityCell name={g.name} email={g.sourceName} kind="entity" />,
    },
    {
      id: 'application',
      header: 'Application',
      width: 190,
      sortable: true,
      value: (g) => g.applicationName,
      render: (g) => <ApplicationCell id={g.applicationId} name={g.applicationName} />,
    },
    {
      id: 'status',
      header: 'Status',
      width: 120,
      sortable: true,
      value: (g) => STATUS[g.status].label,
      render: (g) => <StatusChip intent={STATUS[g.status].intent} label={STATUS[g.status].label} />,
    },
    {
      id: 'linked',
      header: 'Linked Accounts',
      width: 150,
      sortable: true,
      value: (g) => g.linkedAccounts.length,
      render: (g) => <span className="tabular-nums text-text-primary">{g.linkedAccounts.length}</span>,
    },
    {
      id: 'updated',
      header: 'Last Modified',
      width: 190,
      sortable: true,
      value: (g) => g.updatedAt,
      render: (g) => <span className="whitespace-nowrap text-text-secondary">{formatDateTime(g.updatedAt)}</span>,
    },
    {
      id: 'actions',
      header: 'Actions',
      width: 100,
      render: (g) => <TextAction href={href(g.id)}>View</TextAction>,
    },
  ];

  return (
    <DirectoryListPage<IamGroup>
      title="IAM Groups"
      description="Groups in your identity provider that grant access to an application, and the accounts each one links."
      searchPlaceholder="Search by group name e.g. SG-Salesforce-Sales"
      layout="fixed"
      columns={columns}
      rows={rows}
      matches={(g, q) => g.name.toLowerCase().includes(q) || g.applicationName.toLowerCase().includes(q)}
      filterGroups={filterGroups}
      filterMatches={(g, sel) =>
        (!sel.application?.length || sel.application.includes(g.applicationId)) &&
        (!sel.source?.length || sel.source.includes(g.sourceId)) &&
        (!sel.status?.length || sel.status.includes(g.status))
      }
      onOpen={(id) => router.push(href(id))}
      emptyTitle="No IAM Groups"
      emptyMessage="Groups appear here once an identity provider that assigns applications to groups is connected."
    />
  );
}
