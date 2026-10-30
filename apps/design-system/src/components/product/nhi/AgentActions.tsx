'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import BlockOutlined from '@mui/icons-material/BlockOutlined';
import PlayCircleOutline from '@mui/icons-material/PlayCircleOutline';
import { Dialog, Menu, StatusChip, useToast } from '@ds/components';
import { setNonHumanIdentityStatus, type NhiStatus, type NonHumanIdentity } from '@/data/non-human-identities';

export const AGENT_STATUS: Record<NhiStatus, { label: string; intent: 'success' | 'neutral' }> = {
  active: { label: 'Active', intent: 'success' },
  inactive: { label: 'Inactive', intent: 'neutral' },
};

export function AgentStatusChip({ status }: { status: NhiStatus }) {
  return <StatusChip intent={AGENT_STATUS[status].intent} label={AGENT_STATUS[status].label} />;
}

export const agentHref = (id: string) => `/iga/directory/non-human-identities/${id}`;

/**
 * An agent's row actions: open it, or switch it off and back on. Deactivating stops the agent
 * acting anywhere, so it asks first; reactivating is reversible and does not.
 */
export function AgentActions({ agent, onChanged }: { agent: NonHumanIdentity; onChanged: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [confirm, setConfirm] = React.useState(false);
  const active = agent.status === 'active';

  return (
    <>
      <Menu
        ariaLabel={`Actions for ${agent.name}`}
        items={[
          { label: 'View Details', icon: <InfoOutlined sx={{ fontSize: 18 }} />, onClick: () => router.push(agentHref(agent.id)) },
          active
            ? { label: 'Deactivate', icon: <BlockOutlined sx={{ fontSize: 18 }} />, danger: true, onClick: () => setConfirm(true) }
            : {
                label: 'Activate',
                icon: <PlayCircleOutline sx={{ fontSize: 18 }} />,
                onClick: () => {
                  setNonHumanIdentityStatus(agent.id, 'active');
                  toast.success(`${agent.name} activated.`);
                  onChanged();
                },
              },
        ]}
      />
      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={`Deactivate ${agent.name}?`}
        confirmLabel="Deactivate"
        tone="danger"
        onConfirm={() => {
          setNonHumanIdentityStatus(agent.id, 'inactive');
          setConfirm(false);
          toast.success(`${agent.name} deactivated.`);
          onChanged();
        }}
      >
        The agent stops acting in every connected application until it is activated again. Its access stays assigned.
      </Dialog>
    </>
  );
}
