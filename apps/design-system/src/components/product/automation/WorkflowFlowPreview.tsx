'use client';

import * as React from 'react';
import BoltOutlined from '@mui/icons-material/BoltOutlined';
import FilterAltOutlined from '@mui/icons-material/FilterAltOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import { FlowCanvas, FlowStateBadge, type FlowBranchLike, type FlowNodeLike, type FlowSimulation } from '@ds/components';
import { BLOCK_META } from '@/lib/workflow-tree';
import { WORKFLOW_EVENT_META } from '@/data/workflows';
import type { AutomationWorkflow, WorkflowBranch, WorkflowNode } from '@/data/automation-types';
import { ICONS, EVENT_ICONS, blockSummary, tileFor } from './workflow-visuals';
import { ConditionLaneLabel, LaneLabel, SplitLaneLabel } from './LaneLabel';

/** Same id the workflow builder uses for the lifecycle event card. */
export const WORKFLOW_EVENT_NODE_ID = '__event__';

function SelectableNode({
  id,
  selected,
  onSelect,
  children,
  className = '',
  style,
}: {
  id: string;
  selected: boolean;
  onSelect?: (id: string) => void;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  if (!onSelect) {
    return (
      <div style={style} className={className}>
        {children}
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onSelect(id);
      }}
      style={style}
      className={[
        'cursor-pointer text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
        // Selected: a navy halo set off from the card. The card's own ring already says how the
        // block ran (green, red, orange), so selection needs a colour none of those use, and a
        // gap so the two never merge into one thick border.
        selected ? 'shadow-md outline outline-2 outline-offset-4 outline-[var(--ds-color-text-primary)]' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </button>
  );
}

/** Shown on run-history cards only — the canvas is read-only but blocks open detail. */
export function CardInspectHint({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span className="shrink-0 text-icon-subtle" aria-hidden>
      <InfoOutlined sx={{ fontSize: 18 }} />
    </span>
  );
}

/**
 * Read-only twin of the workflow builder canvas.
 *
 * Unlike an approval policy — whose branch structure is collapsed to a stage list
 * because the question there is linear ("who approves, in what order") — a
 * workflow's branching *is* the content. A Multisplit fans one joiner population
 * into per-department lanes; a Conditional routes by attribute. Flatten that and
 * the workflow stops being describable. So this keeps the graph, and simply
 * removes every authoring affordance.
 *
 * Every block is drawn from the same `workflow-visuals` module the builder uses,
 * so the preview and the editor cannot disagree about what a block looks like.
 */
export function WorkflowFlowPreview({
  workflow,
  simulation,
  selectedNodeId = null,
  onSelectNode,
  onClearSelection,
  topInset,
  durations,
  onExpand,
}: {
  workflow: AutomationWorkflow;
  /** Shows an Expand control in the canvas toolbar. */
  onExpand?: () => void;
  /**
   * On a run canvas: how long each block took, by node id ("5m 1s"), shown on the card's right
   * beside the inspect hint — as Okta Workflows marks each executed card with its duration. A
   * block the run never reached has none.
   */
  durations?: Record<string, string>;
  /** Clear space above the flow for actions floated over the canvas — see FlowCanvas. */
  topInset?: number;
  /** Overlay a run's outcome on the graph — passed straight to the canvas. */
  simulation?: FlowSimulation;
  selectedNodeId?: string | null;
  onSelectNode?: (nodeId: string) => void;
  onClearSelection?: () => void;
}) {
  const selectable = Boolean(onSelectNode);
  // On a run canvas each block's icon carries how it ran (check / "!" / running).
  const stateOf = (id: string) => (simulation?.active ? simulation.nodeStates[id] : undefined);
  // Metadata, not a label: quiet, tabular so a column of cards lines its digits up.
  const durationOf = (id: string) =>
    durations?.[id] ? (
      <span className="shrink-0 whitespace-nowrap text-caption tabular-nums text-text-tertiary" title={`Took ${durations[id]}`}>
        {durations[id]}
      </span>
    ) : null;

  const renderCard = (n: FlowNodeLike, { dense }: { dense: boolean }) => {
    const node = n as WorkflowNode;
    const meta = BLOCK_META[node.type];
    const Icon = ICONS[meta.icon] ?? FilterAltOutlined;
    const tile = tileFor(meta.section);
    const title = node.name?.trim() || meta.title;
    const summary = blockSummary(node);
    const selected = selectedNodeId === node.id;

    // Branching blocks keep the rhombus, so the shape still reads as a decision.
    if (meta.branching) {
      const paths =
        node.type === 'multisplitBranch'
          ? (node.branches ?? []).filter((b) => (b as WorkflowBranch).kind === 'split').length
          : (node.branches ?? []).filter(
              (b) => (b as WorkflowBranch).kind === 'if' || (b as WorkflowBranch).kind === 'elseif',
            ).length;
      const unit = node.type === 'multisplitBranch' ? 'branch' : 'condition';
      return (
        <SelectableNode
          id={node.id}
          selected={selected}
          onSelect={onSelectNode}
          className="relative grid h-[188px] w-[188px] place-items-center rounded-2xl"
        >
          <span className="absolute left-1/2 top-1/2 h-[132px] w-[132px] -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-2xl border border-border bg-surface" />
          <span className="relative z-raised flex w-[130px] flex-col items-center gap-1 px-1 text-center">
            <span className="relative grid h-9 w-9 place-items-center rounded-full" style={{ backgroundColor: tile.bg, color: tile.fg }}>
              <Icon sx={{ fontSize: 18 }} />
              <FlowStateBadge state={stateOf(node.id)} />
            </span>
            <span className="text-body-sm-medium leading-tight text-text-primary">{title}</span>
            <span className="text-caption leading-tight text-text-secondary">
              {paths} {unit}
              {paths === 1 ? '' : 's'}
              {durations?.[node.id] ? <span className="tabular-nums text-text-tertiary"> · {durations[node.id]}</span> : null}
            </span>
            <CardInspectHint show={selectable} />
          </span>
        </SelectableNode>
      );
    }

    if (node.type === 'skip' || node.type === 'exit') {
      return (
        <SelectableNode
          id={node.id}
          selected={selected}
          onSelect={onSelectNode}
          className={[
            'inline-flex max-w-[360px] items-center gap-2.5 rounded-pill border bg-surface px-4 py-2',
            selected ? 'border-border' : 'border-border hover:border-border-strong',
          ].join(' ')}
        >
          <span className="relative grid h-7 w-7 shrink-0 place-items-center rounded-md" style={{ backgroundColor: tile.bg, color: tile.fg }}>
            <Icon sx={{ fontSize: 16 }} />
            <FlowStateBadge state={stateOf(node.id)} />
          </span>
          <span className="min-w-0 flex-1 text-body-medium text-text-primary">{title}</span>
          {durationOf(node.id)}
          <CardInspectHint show={selectable} />
        </SelectableNode>
      );
    }

    return (
      <SelectableNode
        id={node.id}
        selected={selected}
        onSelect={onSelectNode}
        className={[
          'flex w-[320px] items-center gap-3 rounded-xl border bg-surface px-4 py-3',
          selected ? 'border-border' : 'border-border hover:border-border-strong',
        ].join(' ')}
      >
        <span className="relative grid h-8 w-8 shrink-0 place-items-center rounded-md" style={{ backgroundColor: tile.bg, color: tile.fg }}>
          <Icon sx={{ fontSize: 18 }} />
          <FlowStateBadge state={stateOf(node.id)} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body-medium leading-tight text-text-primary">{title}</span>
          {!dense && (
            <span className="mt-1 block truncate text-caption leading-tight text-text-secondary">{summary}</span>
          )}
        </span>
        {durationOf(node.id)}
        <CardInspectHint show={selectable} />
      </SelectableNode>
    );
  };

  /** The trigger card — what starts this workflow, mirroring the builder's. */
  const eventCard = () => {
    const ev = workflow.event;
    const selected = selectedNodeId === WORKFLOW_EVENT_NODE_ID;
    if (!ev) {
      return (
        <SelectableNode
          id={WORKFLOW_EVENT_NODE_ID}
          selected={selected}
          onSelect={onSelectNode}
          className={[
            'flex w-[320px] items-center gap-3 rounded-xl border border-dashed bg-surface px-4 py-3',
            'border-border',
          ].join(' ')}
        >
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-subtle text-icon-subtle">
            <BoltOutlined sx={{ fontSize: 18 }} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-body-medium leading-tight text-text-primary">No Trigger Yet</span>
            <span className="mt-1 block truncate text-caption leading-tight text-text-secondary">
              Open the editor to choose an event
            </span>
          </span>
          <CardInspectHint show={selectable} />
        </SelectableNode>
      );
    }
    const EventIcon = EVENT_ICONS[ev.type];
    return (
      <SelectableNode
        id={WORKFLOW_EVENT_NODE_ID}
        selected={selected}
        onSelect={onSelectNode}
        className={[
          'flex w-[320px] items-center gap-3 rounded-xl border bg-surface px-4 py-3',
          'border-border hover:border-border-strong',
        ].join(' ')}
      >
        <span className="relative grid h-8 w-8 shrink-0 place-items-center rounded-md bg-brand-subtle text-brand">
          <EventIcon sx={{ fontSize: 18 }} />
          <FlowStateBadge state={stateOf('__start__')} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body-medium leading-tight text-text-primary">{ev.label}</span>
          <span className="mt-0.5 block truncate text-caption leading-tight text-text-secondary">
            {ev.description || WORKFLOW_EVENT_META[ev.type].description}
          </span>
        </span>
        <CardInspectHint show={selectable} />
      </SelectableNode>
    );
  };

  return (
    <FlowCanvas
      readOnly
      root={workflow.root}
      renderCard={renderCard}
      headerCard={eventCard}
      simulation={simulation}
      topInset={topInset}
      onExpand={onExpand}
      expandLabel="Expand Preview"
      palette={[]}
      onInsert={() => {}}
      onClearSelection={onClearSelection}
      emptyHint="Open the editor to add filters, tasks and branching."
      isTerminal={(n) => (n as WorkflowNode).type === 'exit'}
      renderBranchLabel={(b: FlowBranchLike) => {
        const br = b as unknown as WorkflowBranch;
        if (br.kind === 'if' || br.kind === 'elseif') {
          return <ConditionLaneLabel label={br.label} group={br.condition} />;
        }
        if (br.kind === 'split') {
          return <SplitLaneLabel label={br.label} matchValues={br.matchValues} />;
        }
        return <LaneLabel text={br.label} />;
      }}
    />
  );
}

export default WorkflowFlowPreview;
