'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import AddOutlined from '@mui/icons-material/AddOutlined';
import { Avatar, Button, DirectoryListPage, useToast, type Column, type FilterGroup } from '@ds/components';
import { listAiAgents, type NonHumanIdentity } from '@/data/non-human-identities';
import { AgentActions, AgentStatusChip, AGENT_STATUS, agentHref } from '@/components/product/nhi/AgentActions';
import { formatDateTime } from '@/lib/datetime';

const modelOf = (a: NonHumanIdentity) => a.details.find((d) => d.label === 'Model')?.value ?? '';

/**
 * Non-Human Identities — the AI agents acting in connected applications. The first kind built;
 * service accounts, keys, workloads and pipelines join this page later.
 *
 * The columns follow the reference: what the agent is called and does, its ID in the source,
 * when it was created and last changed (date with time, as everywhere in the product), and
 * whether it is running.
 */
export default function NonHumanIdentitiesPage() {
  const router = useRouter();
  const toast = useToast();
  const [rows, setRows] = React.useState<NonHumanIdentity[]>([]);
  const refresh = React.useCallback(() => setRows(listAiAgents()), []);
  React.useEffect(() => refresh(), [refresh]);

  const models = React.useMemo(() => [...new Set(rows.map(modelOf))].sort(), [rows]);
  const filterGroups: FilterGroup[] = [
    {
      id: 'status',
      label: 'Status',
      optionHeader: 'Status',
      options: (Object.keys(AGENT_STATUS) as (keyof typeof AGENT_STATUS)[]).map((s) => ({ id: s, label: AGENT_STATUS[s].label })),
    },
    {
      id: 'model',
      label: 'Model',
      optionHeader: 'Model',
      searchPlaceholder: 'Search by model e.g. GPT-4.1',
      options: models.map((m) => ({ id: m, label: m })),
    },
  ];

  const columns: Column<NonHumanIdentity>[] = [
    {
      id: 'name',
      header: 'Agent Name',
      sortable: true,
      value: (r) => r.name,
      render: (r) => (
        <span className="flex min-w-0 items-center gap-3">
          <Avatar name={r.name} initials={r.name.charAt(0).toUpperCase()} size="sm" kind="entity" />
          <span className="truncate text-body-sm-medium text-text-primary">{r.name}</span>
        </span>
      ),
    },
    {
      id: 'externalId',
      header: 'ID',
      sortable: true,
      width: '96px',
      value: (r) => r.externalId,
      render: (r) => <span className="tabular-nums text-text-secondary">{r.externalId}</span>,
    },
    { id: 'description', header: 'Description', sortable: true, width: '20%', value: (r) => r.description },
    {
      id: 'createdAt',
      header: 'Created On',
      sortable: true,
      width: '192px',
      value: (r) => r.createdAt,
      render: (r) => <span className="text-text-secondary">{formatDateTime(r.createdAt)}</span>,
    },
    {
      id: 'updatedAt',
      header: 'Last Updated',
      sortable: true,
      width: '192px',
      value: (r) => r.updatedAt,
      render: (r) => <span className="text-text-secondary">{formatDateTime(r.updatedAt)}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      sortable: true,
      width: '112px',
      value: (r) => AGENT_STATUS[r.status].label,
      render: (r) => <AgentStatusChip status={r.status} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      width: '88px',
      align: 'right',
      value: () => '',
      render: (r) => <AgentActions agent={r} onChanged={refresh} />,
    },
  ];

  return (
    <DirectoryListPage<NonHumanIdentity>
      title="Non-Human Identities"
      description="AI agents acting in connected applications, with who owns them, what they can reach and how they behave."
      searchPlaceholder="Search by name or ID e.g. Finance_Chatbot"
      columns={columns}
      rows={rows}
      layout="fixed"
      matches={(r, q) => r.name.toLowerCase().includes(q) || r.externalId.includes(q) || r.description.toLowerCase().includes(q)}
      filterGroups={filterGroups}
      filterMatches={(r, s) => {
        const status = s.status ?? [];
        const model = s.model ?? [];
        return (status.length === 0 || status.includes(r.status)) && (model.length === 0 || model.includes(modelOf(r)));
      }}
      onOpen={(id) => router.push(agentHref(id))}
      emptyTitle="No AI Agents"
      emptyMessage="No AI agent has been discovered or added in a connected application yet."
      downloadable
      actions={
        <Button variant="primary" startIcon={<AddOutlined />} onClick={() => toast.info('Adding an AI agent manually is not available yet.')}>
          Add AI Agent
        </Button>
      }
    />
  );
}
