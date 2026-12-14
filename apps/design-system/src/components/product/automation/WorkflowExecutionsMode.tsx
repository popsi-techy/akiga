'use client';

import * as React from 'react';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import ReceiptLongOutlined from '@mui/icons-material/ReceiptLongOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import AdsClickOutlined from '@mui/icons-material/AdsClickOutlined';
import { EmptyState, FilterButton, IdentityCell, Input, Menu, Modal, StatusChip } from '@ds/components';
import { runUserEmail, runUserName, type ApprovalRun } from '@/data/approval-runs';
import { listWorkflowRuns, retryBlockedReason } from '@/data/workflow-runs';
import type { AutomationWorkflow } from '@/data/automation-types';
import { formatDateTime } from '@/lib/datetime';
import { RUN_SIDE_PANEL, RunOverviewContent, WorkflowRunCanvas, runVersion, useRunRetry, workflowStatus } from './ExecutionHistoryTab';

/**
 * The workflow builder's Execution History mode — the builder's canvas turned to the runs,
 * the way Versions turns it to history. Three columns:
 *
 * - **Left (360px, as the block panel)** — every run of this workflow, newest first: search, status filters, and
 *   one outlined card per run (when, status, who it ran for, run ID, version).
 * - **Centre** — the selected run on the canvas: each block's state, the path it took, and
 *   Run Details / Jump To Failure / Refresh floated over it.
 * - **Right (360px)** — the selected block's details, with Retry on a failed one.
 *
 * The newest run is selected on open, so the canvas is never blank. Everything is read-only;
 * the builder's palette and configuration come back when the mode closes.
 */
export function WorkflowExecutionsMode({
  workflow,
}: {
  /** The saved workflow — runs ran on what was saved, not on unsaved edits. */
  workflow: AutomationWorkflow;
}) {
  const [rev, setRev] = React.useState(0);
  const [refreshing, setRefreshing] = React.useState(false);
  const runs = React.useMemo(() => listWorkflowRuns(workflow.id), [workflow.id, rev]);
  const [selectedId, setSelectedId] = React.useState<string | null>(() => runs[0]?.id ?? null);
  const [detailsOpen, setDetailsOpen] = React.useState(false);

  const refresh = () => {
    if (refreshing) return;
    setRefreshing(true);
    window.setTimeout(() => {
      setRev((n) => n + 1);
      setRefreshing(false);
    }, 600);
  };

  const { requestRetry, retryDialog } = useRunRetry(runs, (next) => {
    setRev((n) => n + 1);
    setSelectedId(next.id);
  });

  // Search and a status filter, as on the history table: only statuses that occur, with counts.
  const [query, setQuery] = React.useState('');
  const [status, setStatus] = React.useState<string | null>(null);
  const statusOptions = React.useMemo(() => {
    const seen = new Map<string, { label: string; count: number }>();
    for (const r of runs) {
      const st = workflowStatus(r);
      const hit = seen.get(st.key);
      if (hit) hit.count += 1;
      else seen.set(st.key, { label: st.label, count: 1 });
    }
    return Array.from(seen, ([value, { label, count }]) => ({ value, label, count }));
  }, [runs]);
  const q = query.trim().toLowerCase();
  const visible = runs.filter((r) => {
    if (status && workflowStatus(r).key !== status) return false;
    if (!q) return true;
    return (
      r.reference.toLowerCase().includes(q) ||
      runUserName(r.targetUserId).toLowerCase().includes(q) ||
      runUserEmail(r.targetUserId).toLowerCase().includes(q)
    );
  });

  const selected = runs.find((r) => r.id === selectedId) ?? null;
  const canRetry = selected?.outcome === 'failed' && !retryBlockedReason(selected);

  return (
    <div className="flex min-h-0 flex-1">
      <aside className={`flex ${RUN_SIDE_PANEL} shrink-0 flex-col border-r border-border bg-surface`}>
        {/* Heading and search read as one block, so no rule between them — the one rule sits
            under the search, where the list starts. No close: the header's Editor / Executions
            switch is the way back. */}
        <h2 className="truncate px-4 pt-4 text-body-sm-strong text-text-primary">Execution History ({runs.length})</h2>

        {runs.length > 0 ? (
          // Search and the status filter on one line: the filter is one choice, so it opens a
          // short menu from the DS FilterButton (orange count when a status is applied) rather
          // than a row of chips that wraps in a side panel.
          <div className="flex items-center gap-2 border-b border-border-subtle px-4 pb-3 pt-3">
            <div className="min-w-0 flex-1">
              <Input
                size="sm"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search runs e.g. WF-3097"
                aria-label="Search Runs"
                startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
              />
            </div>
            {statusOptions.length > 1 ? (
              <Menu
                ariaLabel="Filter by status"
                trigger={<FilterButton count={status ? 1 : 0} onClick={() => {}} />}
                items={[
                  { label: `All Statuses (${runs.length})`, selected: status === null, onClick: () => setStatus(null), divider: true },
                  ...statusOptions.map((o) => ({
                    label: `${o.label} (${o.count})`,
                    selected: status === o.value,
                    onClick: () => setStatus(o.value),
                  })),
                ]}
              />
            ) : null}
          </div>
        ) : null}

        <div className="ds-scroll min-h-0 flex-1 overflow-y-auto px-3 py-3">
          {runs.length === 0 ? (
            <EmptyState
              icon={<ReceiptLongOutlined />}
              title="No Runs Yet"
              description="Runs appear here once the workflow is active and its event fires for an identity."
            />
          ) : visible.length === 0 ? (
            <EmptyState
              icon={<SearchOutlined />}
              title="No Matching Runs"
              description="No runs match your search and filter. Try a different term or clear the status filter."
            />
          ) : (
            <ul role="listbox" aria-label="Runs" className="m-0 flex list-none flex-col gap-2 p-0">
              {visible.map((r) => (
                <li key={r.id}>
                  <RunRow run={r} selected={r.id === selectedId} onSelect={() => setSelectedId(r.id)} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>

      {selected ? (
        <WorkflowRunCanvas
          run={selected}
          workflow={workflow}
          onRetry={canRetry ? () => requestRetry(selected.id) : undefined}
          onRefresh={refresh}
          refreshing={refreshing}
          onRunDetails={() => setDetailsOpen(true)}
        />
      ) : (
        <div className="grid min-w-0 flex-1 place-items-center bg-subtle">
          <EmptyState
            size="md"
            icon={<AdsClickOutlined />}
            title="Select a Run"
            description="Choose a run on the left to see the path it took through this workflow."
          />
        </div>
      )}

      <Modal
        open={detailsOpen && selected !== null}
        onClose={() => setDetailsOpen(false)}
        title="Run Details"
        subtitle={selected ? `${selected.reference} · ${selected.request}` : undefined}
        icon={<InfoOutlined />}
        width={560}
      >
        {selected ? <RunOverviewContent run={selected} isWorkflow /> : null}
      </Modal>
      {retryDialog}
    </div>
  );
}

/**
 * One run in the list, as an outlined card (the list-of-cards look used across the product):
 * when it ran and how it went on top, who it ran for as avatar, name and email, then the run
 * ID and version in a quiet footer. Selected takes the brand border alone, on the white card.
 */
function RunRow({ run, selected, onSelect }: { run: ApprovalRun; selected: boolean; onSelect: () => void }) {
  const st = workflowStatus(run);
  const email = runUserEmail(run.targetUserId);
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={onSelect}
      className={[
        'w-full rounded-lg border px-3 pb-2.5 pt-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
        selected ? 'border-brand bg-surface' : 'border-border bg-surface hover:border-border-strong',
      ].join(' ')}
    >
      <div className="flex items-center justify-between gap-2">
        {/* No clock glyph: a date reads as a date, and the room keeps it whole beside the
            widest status ("Partial Failure"). */}
        <time dateTime={run.startedAt} className="min-w-0 truncate text-body-sm tabular-nums text-text-primary">
          {formatDateTime(run.startedAt)}
        </time>
        <StatusChip intent={st.intent} label={st.label} />
      </div>
      <IdentityCell className="mt-3" name={runUserName(run.targetUserId)} email={email || undefined} />
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-border-subtle pt-2 text-caption text-text-secondary">
        <span className="tabular-nums">{run.reference}</span>
        <span>{runVersion(run.id)}</span>
      </div>
    </button>
  );
}

export default WorkflowExecutionsMode;
