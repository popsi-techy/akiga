'use client';

import * as React from 'react';
import Link from 'next/link';
import AssignmentLateOutlined from '@mui/icons-material/AssignmentLateOutlined';
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import HighlightOffOutlined from '@mui/icons-material/HighlightOffOutlined';
import TimelineOutlined from '@mui/icons-material/TimelineOutlined';
import NewReleasesOutlined from '@mui/icons-material/NewReleasesOutlined';
import GppMaybeOutlined from '@mui/icons-material/GppMaybeOutlined';
import SmartToy from '@mui/icons-material/SmartToy';
import BarChartIcon from '@mui/icons-material/BarChart';
import ErrorIcon from '@mui/icons-material/Error';
import {
  AppIcon,
  Avatar,
  Card,
  ColumnChart,
  Dialog,
  EmptyState,
  IconTile,
  IdentityCell,
  InfoRow,
  InfoRowGroup,
  OverflowChips,
  Select,
  StatTile,
  StatusChip,
  useToast,
  type Column,
} from '@ds/components';
import { RelationTable, RiskScoreChip, infoIcon } from '@/components/product/directory';
import {
  nhiAccess,
  nhiActivity,
  nhiConflictingEntitlements,
  nhiMetrics,
  nhiOwners,
  nhiRules,
  nhiSodViolations,
  nhiUsers,
  nhiWeeklyActivity,
  revokeNhiAccess,
  type NhiAccess,
  type NhiOwner,
  type NhiRule,
  type NhiUser,
  type NonHumanIdentity,
} from '@/data/non-human-identities';
import { formatDateTime } from '@/lib/datetime';
import { AgentStatusChip } from './AgentActions';

const METRIC_ICON: Record<string, React.ReactNode> = {
  pending: <AssignmentLateOutlined />,
  success: <TaskAltOutlined />,
  latency: <ScheduleOutlined />,
  apps: <AppsOutlined />,
};

/* ------------------------------------------------------------------ Details */

/**
 * The first tab: what the agent is, how well it runs, and how busy it was this week. The facts
 * that sat in a card above the tabs in the reference live here, so every tab has the full width
 * and the header stays one band.
 */
export function AgentDetailsTab({ agent }: { agent: NonHumanIdentity }) {
  const metrics = nhiMetrics(agent.id);
  const week = nhiWeeklyActivity(agent.id);
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((m) => (
          <StatTile key={m.key} label={m.label} value={m.value} hint={m.hint} icon={METRIC_ICON[m.key]} tone="neutral" />
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Agent Details" icon={<SmartToy />} padding="none">
          <InfoRowGroup>
            {agent.details.map((d) => (
              <InfoRow
                key={d.label}
                icon={infoIcon.type}
                label={d.label}
                value={d.chip ? <StatusChip intent="neutral" dot={false} label={d.value} /> : d.value}
              />
            ))}
            <InfoRow icon={infoIcon.risk} label="Risk Score" value={<RiskScoreChip score={agent.riskScore} />} />
            <InfoRow icon={infoIcon.status} label="Status" value={<AgentStatusChip status={agent.status} />} />
            <InfoRow icon={infoIcon.started} label="Created On" value={formatDateTime(agent.createdAt)} />
            <InfoRow icon={infoIcon.completed} label="Last Updated" value={formatDateTime(agent.updatedAt)} />
          </InfoRowGroup>
        </Card>
        <Card title="Weekly API Calls" icon={<BarChartIcon />} subtitle="Last 7 days">
          <ColumnChart columns={week} unit="API calls" height={220} ariaLabel={`API calls per day for ${agent.name}, last 7 days`} />
        </Card>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Owners */

const OWNER_KIND: Record<NhiOwner['kind'], string> = { 'governance-team': 'Governance Team', 'user-identity': 'User Identity' };

export function AgentOwnersTab({ agent, onOpen }: { agent: NonHumanIdentity; onOpen: (href: string) => void }) {
  const owners = nhiOwners(agent.id).map((o) => ({ ...o, rowId: o.id }));
  const columns: Column<NhiOwner & { rowId: string }>[] = [
    {
      id: 'name',
      header: 'Owner',
      value: (r) => r.name,
      render: (r) =>
        r.kind === 'user-identity' ? (
          <IdentityCell name={r.name} />
        ) : (
          <span className="flex items-center gap-3">
            <Avatar name={r.name} initials={r.name.charAt(0).toUpperCase()} size="sm" kind="entity" />
            <span className="text-body-sm-medium text-text-primary">{r.name}</span>
          </span>
        ),
    },
    { id: 'kind', header: 'Type', value: (r) => OWNER_KIND[r.kind], render: (r) => <StatusChip intent="neutral" dot={false} label={OWNER_KIND[r.kind]} /> },
    { id: 'assignedAt', header: 'Assigned On', value: (r) => r.assignedAt, render: (r) => formatDateTime(r.assignedAt) },
  ];
  return (
    <RelationTable
      columns={columns}
      rows={owners.map((o) => ({ ...o, id: o.rowId }))}
      onRowClick={(r) => onOpen(r.kind === 'governance-team' ? `/iga/directory/governance-teams/${r.id}` : `/iga/directory/user-identities/${r.id}`)}
      emptyTitle="No Owners"
      emptyMessage="Nobody is accountable for this agent yet. An agent without an owner cannot be certified or reviewed."
    />
  );
}

/* ------------------------------------------------------------------ Access */

export function AgentAccessTab({ agent, onChanged }: { agent: NonHumanIdentity; onChanged: () => void }) {
  const toast = useToast();
  const [rows, setRows] = React.useState<NhiAccess[]>(() => nhiAccess(agent.id));
  const [revoking, setRevoking] = React.useState<NhiAccess | null>(null);
  const conflicting = nhiConflictingEntitlements(agent.id);

  const columns: Column<NhiAccess>[] = [
    {
      id: 'application',
      header: 'Application',
      value: (r) => r.application,
      render: (r) => (
        <span className="flex items-center gap-3">
          <AppIcon app={r.application} size={28} variant="outlined" />
          <span className="text-body-sm-medium text-text-primary">{r.application}</span>
        </span>
      ),
    },
    {
      id: 'entitlements',
      header: 'Entitlements',
      value: (r) => r.entitlements.map((e) => e.name).join(', '),
      render: (r) => (
        <span className="flex items-center gap-2">
          <OverflowChips items={r.entitlements.map((e) => ({ id: e.id, name: e.name }))} />
          {r.entitlements.some((e) => conflicting.has(e.name)) ? (
            <StatusChip intent="danger" dot={false} label="SoD Conflict" />
          ) : null}
        </span>
      ),
    },
    { id: 'grantedAt', header: 'Granted On', value: (r) => r.grantedAt, render: (r) => formatDateTime(r.grantedAt) },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      value: () => '',
      render: (r) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setRevoking(r);
          }}
          className="rounded-sm text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
        >
          Revoke
        </button>
      ),
    },
  ];

  return (
    <>
      <RelationTable
        columns={columns}
        rows={rows}
        emptyTitle="No Access"
        emptyMessage="This agent holds no access in any connected application."
      />
      <Dialog
        open={revoking !== null}
        onClose={() => setRevoking(null)}
        title={`Revoke ${revoking?.application} access?`}
        confirmLabel="Revoke"
        tone="danger"
        onConfirm={() => {
          if (!revoking) return;
          setRows(revokeNhiAccess(agent.id, revoking.id));
          toast.success(`${revoking.application} access revoked from ${agent.name}.`);
          setRevoking(null);
          onChanged();
        }}
      >
        {revoking
          ? `${agent.name} loses ${revoking.entitlements.map((e) => e.name).join(', ')} in ${revoking.application}. Anything it does there stops working.`
          : null}
      </Dialog>
    </>
  );
}

/* ------------------------------------------------------------------ Activity Log */

const RANGES = [
  { value: '2h', label: 'Last 2 Hours', scale: 1 },
  { value: '24h', label: 'Last 24 Hours', scale: 4 },
  { value: '7d', label: 'Last 7 Days', scale: 15 },
];

export function AgentActivityTab({ agent }: { agent: NonHumanIdentity }) {
  const [range, setRange] = React.useState('2h');
  const scale = RANGES.find((r) => r.value === range)?.scale ?? 1;
  const a = nhiActivity(agent.id);
  const tiles = [
    { key: 'risk', label: 'High Risk Actions', value: a.highRiskActions * scale, icon: <WarningAmberOutlined /> },
    { key: 'failed', label: 'Failed Actions', value: a.failedActions * scale, icon: <HighlightOffOutlined /> },
    { key: 'anomalies', label: 'Anomalies Detected', value: a.anomalies * scale, icon: <TimelineOutlined /> },
    { key: 'patterns', label: 'New Access Patterns', value: a.newAccessPatterns * scale, icon: <NewReleasesOutlined /> },
  ];
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-h5 text-text-primary">Activity Insights</h2>
        <div className="w-44">
          <Select value={range} onChange={setRange} options={RANGES.map(({ value, label }) => ({ value, label }))} />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => (
          <StatTile key={t.key} label={t.label} value={t.value} icon={t.icon} tone="neutral" />
        ))}
      </div>
      <Card title="Attention Required" icon={<ErrorIcon />} padding="none">
        {a.attention.length ? (
          <ul className="divide-y divide-border">
            {a.attention.map((item) => (
              <li key={item.id} className="flex gap-3 px-5 py-4">
                <IconTile
                  icon={item.severity === 'danger' ? <ErrorOutlineOutlined /> : <WarningAmberOutlined />}
                  tone={item.severity}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-body-sm-medium text-text-primary">{item.title}</p>
                    <span className="shrink-0 text-caption text-text-tertiary">{formatDateTime(item.at)}</span>
                  </div>
                  <p className="mt-0.5 text-body-sm text-text-secondary">{item.description}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {item.tags.map((t) => (
                      <StatusChip key={t.label} intent={t.intent} dot={false} label={t.label} />
                    ))}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={<TaskAltOutlined />} title="Nothing Needs Attention" description="No risky or unusual activity in this period." />
        )}
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ SoD Violations */

const SEVERITY: Record<string, { label: string; intent: 'danger' | 'caution' | 'warning' }> = {
  critical: { label: 'Critical', intent: 'danger' },
  high: { label: 'High', intent: 'caution' },
  medium: { label: 'Medium', intent: 'warning' },
};

export function AgentSodTab({ agent }: { agent: NonHumanIdentity }) {
  const violations = nhiSodViolations(agent.id);
  if (!violations.length) {
    return (
      <div className="rounded-lg border border-border bg-surface">
        <EmptyState icon={<GppMaybeOutlined />} title="No SoD Violations" description="No two entitlements this agent holds break a separation of duties rule." />
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {violations.map((v) => (
        <Card key={v.id} padding="none">
          <div className="flex items-start gap-3 px-5 py-4">
            <IconTile icon={<GppMaybeOutlined />} tone="danger" size="sm" />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3">
                <p className="text-body-sm-strong text-text-primary">{v.title}</p>
                <StatusChip intent={SEVERITY[v.severity].intent} dot={false} label={SEVERITY[v.severity].label} />
              </div>
              <p className="mt-0.5 text-body-sm text-text-secondary">{v.description}</p>
              {/* The reason as the two entitlements, so the fix (revoke one) is obvious. */}
              <div className="mt-3 rounded-md bg-subtle px-3 py-2.5">
                <p className="text-caption text-text-tertiary">Why</p>
                <p className="mt-1 flex flex-wrap items-center gap-1.5 text-body-sm text-text-secondary">
                  The agent holds both
                  <StatusChip intent="neutral" dot={false} label={v.pair[0]} />
                  and
                  <StatusChip intent="neutral" dot={false} label={v.pair[1]} />
                </p>
              </div>
              <Link
                href="/iga/sod-policies"
                className="mt-3 inline-block rounded-sm text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
              >
                View {v.ruleset} Ruleset
              </Link>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ Users */

const USAGE: Record<NhiUser['usage'], { label: string; intent: 'warning' | 'info' | 'neutral' }> = {
  high: { label: 'High', intent: 'warning' },
  medium: { label: 'Medium', intent: 'info' },
  low: { label: 'Low', intent: 'neutral' },
};

export function AgentUsersTab({ agent, onOpen }: { agent: NonHumanIdentity; onOpen: (href: string) => void }) {
  const users = nhiUsers(agent.id).map((u) => ({ ...u, id: u.identityId }));
  const columns: Column<NhiUser & { id: string }>[] = [
    { id: 'name', header: 'User Identity', value: (r) => r.name, render: (r) => <IdentityCell name={r.name} email={r.email} /> },
    { id: 'role', header: 'Job Title', value: (r) => r.role },
    { id: 'accessLevel', header: 'Access Level', value: (r) => r.accessLevel, render: (r) => <StatusChip intent="neutral" dot={false} label={r.accessLevel} /> },
    { id: 'usage', header: 'Usage', value: (r) => USAGE[r.usage].label, render: (r) => <StatusChip intent={USAGE[r.usage].intent} dot={false} label={USAGE[r.usage].label} /> },
    { id: 'lastActiveAt', header: 'Last Activity', value: (r) => r.lastActiveAt, render: (r) => formatDateTime(r.lastActiveAt) },
  ];
  return (
    <RelationTable
      columns={columns}
      rows={users}
      onRowClick={(r) => onOpen(`/iga/directory/user-identities/${r.identityId}`)}
      emptyTitle="No Users"
      emptyMessage="No user identity has used this agent yet."
    />
  );
}

/* ------------------------------------------------------------------ Rules */

const RULE_ACTION: Record<NhiRule['action'], 'danger' | 'warning' | 'info'> = { Block: 'danger', 'Require Approval': 'warning', Alert: 'info' };

export function AgentRulesTab({ agent }: { agent: NonHumanIdentity }) {
  const rules = nhiRules(agent.id);
  const columns: Column<NhiRule>[] = [
    {
      id: 'name',
      header: 'Rule',
      value: (r) => r.name,
      render: (r) => (
        <span className="block min-w-0">
          <span className="block text-body-sm-medium text-text-primary">{r.name}</span>
          <span className="block text-caption text-text-secondary">{r.description}</span>
        </span>
      ),
    },
    { id: 'action', header: 'Action', value: (r) => r.action, render: (r) => <StatusChip intent={RULE_ACTION[r.action]} dot={false} label={r.action} /> },
    {
      id: 'enabled',
      header: 'Status',
      value: (r) => (r.enabled ? 'Enabled' : 'Disabled'),
      render: (r) => <StatusChip intent={r.enabled ? 'success' : 'neutral'} label={r.enabled ? 'Enabled' : 'Disabled'} />,
    },
  ];
  return <RelationTable columns={columns} rows={rules} emptyTitle="No Rules" emptyMessage="No guardrails are set for this agent." />;
}
