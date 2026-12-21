'use client';

import * as React from 'react';
import { useParams } from 'next/navigation';
import SmartToyOutlined from '@mui/icons-material/SmartToyOutlined';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import GppMaybeOutlined from '@mui/icons-material/GppMaybeOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import AddCircleOutline from '@mui/icons-material/AddCircleOutline';
import SyncOutlined from '@mui/icons-material/SyncOutlined';
import {
  AppIcon,
  Avatar,
  Drawer,
  RelationshipCanvas,
  StatusChip,
  TimelineItem,
  type CanvasEdge,
  type CanvasNode,
} from '@ds/components';
import { DetailNotFound } from '@/components/product/directory';
import {
  getNonHumanIdentity,
  nhiAccess,
  nhiConflictingEntitlements,
  nhiOwners,
  nhiSodViolations,
  nhiTimeline,
  nhiUsers,
  type NhiSodViolation,
} from '@/data/non-human-identities';
import { AgentStatusChip } from '@/components/product/nhi/AgentActions';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { formatDateTime } from '@/lib/datetime';

type Kind = 'agent' | 'application' | 'entitlement' | 'owner' | 'user';
type GraphNode = CanvasNode & { kind: Kind; title: string; meta: string; conflict?: boolean };

const COLUMNS = ['Entitlements', 'Applications', 'Agent', 'Owners and Users'];

/**
 * The agent's knowledge graph: everything it can reach and everyone answerable for it, end to
 * end, on the canvas frame (visual-language §8.3–8.4 — only the graph scrolls). Read left to
 * right: entitlements → the applications that grant them → the agent → its owners and users.
 *
 * The reference drew this radially. A radial layout has no reading order and its edges cross as
 * soon as an app holds a few entitlements; the DS `RelationshipCanvas` keeps every relationship
 * and gives each kind its own column, so "what can it touch" and "who answers for it" sit on
 * opposite sides of the agent. Entitlements in an SoD conflict carry a warning mark; selecting
 * one opens the violation.
 */
export default function AgentKnowledgeGraphPage() {
  const id = String(useParams().id);
  const agent = getNonHumanIdentity(id);
  const [selected, setSelected] = React.useState<string | null>(null);
  const [conflictsOnly, setConflictsOnly] = React.useState(false);
  const [timelineOpen, setTimelineOpen] = React.useState(false);
  const [violation, setViolation] = React.useState<NhiSodViolation | null>(null);

  useSetBreadcrumbs(
    agent
      ? [
          { label: 'Identities', href: '/iga/identities' },
          { label: 'Non-Human Identities', href: '/iga/directory/non-human-identities' },
          { label: agent.name, href: `/iga/directory/non-human-identities/${agent.id}` },
          { label: 'Knowledge Graph' },
        ]
      : null,
  );

  const graph = React.useMemo(() => {
    if (!agent) return { nodes: [] as GraphNode[], edges: [] as CanvasEdge[] };
    const conflicting = nhiConflictingEntitlements(agent.id);
    const model = agent.details.find((d) => d.label === 'Model')?.value ?? 'AI Agent';
    const nodes: GraphNode[] = [{ id: 'agent', column: 2, kind: 'agent', title: agent.name, meta: model }];
    const edges: CanvasEdge[] = [];
    for (const a of nhiAccess(agent.id)) {
      const appId = `app:${a.application}`;
      nodes.push({ id: appId, column: 1, kind: 'application', title: a.application, meta: `Application · ${a.entitlements.length} ${a.entitlements.length === 1 ? 'entitlement' : 'entitlements'}` });
      edges.push({ id: `e:${appId}`, source: 'agent', target: appId, label: 'accesses' });
      for (const e of a.entitlements) {
        nodes.push({ id: e.id, column: 0, kind: 'entitlement', title: e.name, meta: e.code, conflict: conflicting.has(e.name) });
        edges.push({ id: `e:${e.id}`, source: appId, target: e.id, label: 'grants' });
      }
    }
    for (const o of nhiOwners(agent.id)) {
      nodes.push({ id: `owner:${o.id}`, column: 3, kind: 'owner', title: o.name, meta: o.kind === 'governance-team' ? 'Owner · Governance Team' : 'Owner · User Identity' });
      edges.push({ id: `e:owner:${o.id}`, source: 'agent', target: `owner:${o.id}`, label: 'owned by' });
    }
    for (const u of nhiUsers(agent.id)) {
      nodes.push({ id: `user:${u.identityId}`, column: 3, kind: 'user', title: u.name, meta: `User · ${u.accessLevel}` });
      edges.push({ id: `e:user:${u.identityId}`, source: 'agent', target: `user:${u.identityId}`, label: 'used by' });
    }
    return { nodes, edges };
  }, [agent]);

  // Conflicts mode keeps the conflicting entitlements, their apps and the agent; selection keeps
  // a node and its direct neighbours. Everything else steps back.
  const dimmed = React.useMemo(() => {
    let keep: Set<string> | null = null;
    if (conflictsOnly) {
      const bad = graph.nodes.filter((n) => n.conflict).map((n) => n.id);
      const apps = graph.edges.filter((e) => bad.includes(e.target)).map((e) => e.source);
      keep = new Set(['agent', ...bad, ...apps]);
    } else if (selected) {
      keep = new Set([selected]);
      for (const e of graph.edges) {
        if (e.source === selected) keep.add(e.target);
        if (e.target === selected) keep.add(e.source);
      }
    }
    return keep ? new Set(graph.nodes.filter((n) => !keep!.has(n.id)).map((n) => n.id)) : undefined;
  }, [conflictsOnly, selected, graph]);

  if (!agent) {
    return <DetailNotFound title="AI Agent Not Found" backHref="/iga/directory/non-human-identities" backLabel="Back to Non-Human Identities" />;
  }
  const violations = nhiSodViolations(agent.id);
  const timeline = nhiTimeline(agent.id);

  const openNode = (nodeId: string) => {
    setSelected(nodeId);
    const node = graph.nodes.find((n) => n.id === nodeId);
    if (node?.conflict) setViolation(violations.find((v) => v.pair.includes(node.title)) ?? null);
  };

  const renderNode = (node: CanvasNode, ctx: { selected: boolean }) => {
    const n = node as GraphNode;
    const mark =
      n.kind === 'agent' ? (
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-brand-subtle text-brand">
          <SmartToyOutlined sx={{ fontSize: 18 }} />
        </span>
      ) : n.kind === 'application' ? (
        <AppIcon app={n.title} size={28} variant="outlined" />
      ) : (
        <Avatar name={n.title} initials={n.title.charAt(0).toUpperCase()} size="sm" kind={n.kind === 'user' ? 'person' : 'entity'} />
      );
    return (
      <div
        className={[
          'flex h-full w-full items-center gap-2.5 rounded-lg border bg-surface px-3 py-2 transition-shadow',
          ctx.selected
            ? 'border-brand shadow-sm ring-2 ring-brand-subtle'
            : n.kind === 'agent'
              ? 'border-brand shadow-sm'
              : n.conflict
                ? 'border-[var(--ds-color-status-danger-border)] hover:shadow-sm'
                : 'border-border hover:border-border-strong hover:shadow-sm',
        ].join(' ')}
      >
        {mark}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body-sm-strong text-text-primary">{n.title}</span>
          <span className="block truncate text-caption text-text-tertiary">{n.meta}</span>
        </span>
        {n.conflict ? (
          <span className="shrink-0" title="In an SoD conflict">
            <WarningAmberOutlined sx={{ fontSize: 18, color: 'var(--ds-color-status-danger-fg)' }} />
          </span>
        ) : null}
      </div>
    );
  };

  const toolbarButton = (label: string, icon: React.ReactNode, onClick: () => void, pressed?: boolean) => (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={[
        'inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-caption-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
        pressed ? 'bg-surface-selected text-brand' : 'text-text-secondary hover:bg-surface-hover',
      ].join(' ')}
    >
      {icon}
      {label}
    </button>
  );

  return (
    <div className="ds-bleed-x -my-6 flex h-[calc(100%+3rem)] flex-col">
      {/* Header band: the subject, and what this view is for. */}
      <div className="flex shrink-0 items-center gap-3 border-b border-border bg-canvas px-5 py-3">
        <Avatar name={agent.name} initials={agent.name.charAt(0).toUpperCase()} size="md" kind="entity" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <h1 className="truncate text-h5 text-text-primary">{agent.name}</h1>
            <AgentStatusChip status={agent.status} />
          </div>
          <p className="truncate text-body-sm text-text-secondary">
            Knowledge graph: what the agent can reach, and who owns and uses it.
          </p>
        </div>
        {violations.length ? (
          <StatusChip intent="danger" dot={false} label={`SoD Policy Violations (${violations.length})`} />
        ) : null}
      </div>
      <div className="min-h-0 flex-1">
        <RelationshipCanvas
          nodes={graph.nodes}
          edges={graph.edges}
          columnLabels={COLUMNS}
          renderNode={renderNode}
          selectedNodeId={selected}
          dimmedNodeIds={dimmed}
          frameNodeId="agent"
          onNodeClick={openNode}
          onBackgroundClick={() => setSelected(null)}
          ariaLabel={`Knowledge graph for ${agent.name}`}
          nodeWidth={240}
          nodeHeight={60}
          toolbarExtras={
            <>
              {violations.length
                ? toolbarButton('SoD Conflicts', <GppMaybeOutlined sx={{ fontSize: 16 }} />, () => setConflictsOnly((v) => !v), conflictsOnly)
                : null}
              {toolbarButton('Timeline', <HistoryOutlined sx={{ fontSize: 16 }} />, () => setTimelineOpen(true))}
            </>
          }
          emptyTitle="Nothing Connected"
          emptyMessage="This agent has no access, owners or users yet."
        />
      </div>

      {/* An entitlement in conflict, opened from the graph. */}
      <Drawer
        open={violation !== null}
        onClose={() => setViolation(null)}
        title={violation?.title ?? 'SoD Policy Violation'}
        subtitle={violation ? `${violation.ruleset} ruleset` : undefined}
        icon={<GppMaybeOutlined />}
        width={440}
      >
        {violation ? (
          <div className="space-y-4">
            <StatusChip intent={violation.severity === 'medium' ? 'warning' : 'caution'} dot={false} label={violation.severity === 'medium' ? 'Medium' : 'High'} />
            <p className="text-body-sm text-text-secondary">{violation.description}</p>
            <div className="rounded-md bg-subtle px-3 py-2.5">
              <p className="text-caption text-text-tertiary">Why</p>
              <p className="mt-1 flex flex-wrap items-center gap-1.5 text-body-sm text-text-secondary">
                The agent holds both
                <StatusChip intent="neutral" dot={false} label={violation.pair[0]} />
                and
                <StatusChip intent="neutral" dot={false} label={violation.pair[1]} />
              </p>
            </div>
            <p className="text-body-sm text-text-secondary">Revoke one of the two on the agent’s Access tab to resolve it.</p>
          </div>
        ) : null}
      </Drawer>

      {/* How the agent's access came to be, newest first. */}
      <Drawer
        open={timelineOpen}
        onClose={() => setTimelineOpen(false)}
        title="Access Timeline"
        subtitle={`Every grant and change for ${agent.name}`}
        icon={<HistoryOutlined />}
        width={440}
      >
        <ol>
          {timeline.map((t, i) => (
            <TimelineItem
              key={t.id}
              icon={t.kind === 'updated' ? <SyncOutlined sx={{ fontSize: 16 }} /> : <AddCircleOutline sx={{ fontSize: 16 }} />}
              tone={t.kind === 'updated' ? 'info' : 'success'}
              first={i === 0}
              last={i === timeline.length - 1}
            >
              <div className="pb-5 pt-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-body-sm-medium text-text-primary">{t.label}</p>
                  <StatusChip intent="neutral" dot={false} label={t.source} />
                </div>
                <p className="mt-0.5 text-body-sm text-text-secondary">{t.target}</p>
                <p className="mt-0.5 text-caption text-text-tertiary">{formatDateTime(t.at)}</p>
              </div>
            </TimelineItem>
          ))}
        </ol>
      </Drawer>
    </div>
  );
}
