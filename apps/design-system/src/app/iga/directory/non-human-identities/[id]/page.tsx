'use client';

import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import HubOutlined from '@mui/icons-material/HubOutlined';
import { Avatar, Button, type TabItem } from '@ds/components';
import { DetailShell, DetailNotFound } from '@/components/product/directory';
import {
  getNonHumanIdentity,
  nhiAccess,
  nhiOwners,
  nhiRules,
  nhiSodViolations,
  nhiUsers,
} from '@/data/non-human-identities';
import { AgentActions, AgentStatusChip } from '@/components/product/nhi/AgentActions';
import {
  AgentAccessTab,
  AgentActivityTab,
  AgentDetailsTab,
  AgentOwnersTab,
  AgentRulesTab,
  AgentSodTab,
  AgentUsersTab,
} from '@/components/product/nhi/AgentTabs';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';

/**
 * An AI agent — the padded object detail (visual-language §8.2): one identity band, then tabs.
 * The reference stacked a details card and a knowledge-graph card above the tabs; here the
 * details are the first tab and the graph is a header action, so every tab gets the full height
 * and the band stays one line.
 */
export default function AiAgentDetailPage() {
  const id = String(useParams().id);
  const router = useRouter();
  const [tab, setTab] = React.useState('details');
  // Bumped after a status change or a revoke, so counts and chips re-read the store.
  const [version, bump] = React.useReducer((n: number) => n + 1, 0);
  const agent = React.useMemo(() => getNonHumanIdentity(id), [id, version]); // eslint-disable-line react-hooks/exhaustive-deps

  useSetBreadcrumbs(
    agent
      ? [
          { label: 'Identities', href: '/iga/identities' },
          { label: 'Non-Human Identities', href: '/iga/directory/non-human-identities' },
          { label: agent.name },
        ]
      : null,
  );

  if (!agent) {
    return <DetailNotFound title="AI Agent Not Found" backHref="/iga/directory/non-human-identities" backLabel="Back to Non-Human Identities" />;
  }

  const sod = nhiSodViolations(agent.id).length;
  const tabs: TabItem[] = [
    { value: 'details', label: 'Details' },
    { value: 'owners', label: 'Owners', count: nhiOwners(agent.id).length },
    { value: 'access', label: 'Access', count: nhiAccess(agent.id).length },
    { value: 'activity', label: 'Activity Log' },
    { value: 'sod', label: 'SoD Policy Violations', count: sod },
    { value: 'users', label: 'Users', count: nhiUsers(agent.id).length },
    { value: 'rules', label: 'Rules', count: nhiRules(agent.id).length },
  ];

  return (
    <DetailShell
      avatar={<Avatar name={agent.name} initials={agent.name.charAt(0).toUpperCase()} size="md" kind="entity" />}
      title={agent.name}
      idText={agent.externalId}
      chips={<AgentStatusChip status={agent.status} />}
      description={agent.description}
      actions={
        <>
          <Button variant="secondary" startIcon={<HubOutlined />} onClick={() => router.push(`/iga/directory/non-human-identities/${agent.id}/knowledge-graph`)}>
            Knowledge Graph
          </Button>
          <AgentActions agent={agent} onChanged={bump} />
        </>
      }
      tabs={tabs}
      tab={tab}
      onTab={setTab}
    >
      {tab === 'details' && <AgentDetailsTab agent={agent} />}
      {tab === 'owners' && <AgentOwnersTab agent={agent} onOpen={(href) => router.push(href)} />}
      {tab === 'access' && <AgentAccessTab agent={agent} onChanged={bump} />}
      {tab === 'activity' && <AgentActivityTab agent={agent} />}
      {tab === 'sod' && <AgentSodTab agent={agent} />}
      {tab === 'users' && <AgentUsersTab agent={agent} onOpen={(href) => router.push(href)} />}
      {tab === 'rules' && <AgentRulesTab agent={agent} />}
    </DetailShell>
  );
}
