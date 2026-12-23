'use client';

import * as React from 'react';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import PendingOutlined from '@mui/icons-material/PendingOutlined';
import ReplayOutlined from '@mui/icons-material/ReplayOutlined';
import Sync from '@mui/icons-material/Sync';
import { Accordion, AppIcon, Button, Card, DonutChart, Menu, StatusChip, Tooltip } from '@ds/components';
import { canComplete, canRetry, type ProvisioningTask, type TaskStatus } from '@/data/provisioning-tasks';
import { formatDateTime } from '@/lib/datetime';

/**
 * How a technical role lands: one provisioning task per entitlement, grouped by where each stands.
 *
 * Failed comes first and opens on its own, because it is the group that needs someone. The rest
 * stay folded, so a role with forty entitlements is no taller than one with four.
 */

type Group = { id: string; label: string; statuses: TaskStatus[]; intent: 'danger' | 'warning' | 'info' | 'success'; color: string; Icon: typeof Sync };

const GROUPS: Group[] = [
  { id: 'failed', label: 'Failed', statuses: ['Failed', 'Blocked'], intent: 'danger', color: 'var(--ds-color-status-danger-solid)', Icon: ErrorOutline },
  { id: 'pending', label: 'Pending', statuses: ['Pending', 'Waiting on Prerequisite'], intent: 'warning', color: 'var(--ds-color-status-warning-solid)', Icon: PendingOutlined },
  { id: 'running', label: 'In Progress', statuses: ['In Progress'], intent: 'info', color: 'var(--ds-color-status-info-solid)', Icon: Sync },
  { id: 'done', label: 'Provisioned', statuses: ['Provisioned', 'Skipped'], intent: 'success', color: 'var(--ds-color-status-success-solid)', Icon: CheckCircleOutline },
];

const inGroup = (tasks: ProvisioningTask[], g: Group) => tasks.filter((t) => g.statuses.includes(t.status));

/** The card's one chip: the most urgent group, with its count until everything landed. */
export function roleProvisioningStatus(tasks: ProvisioningTask[]): { label: string; intent: Group['intent'] } {
  const top = GROUPS.find((g) => inGroup(tasks, g).length > 0) ?? GROUPS[GROUPS.length - 1];
  return { intent: top.intent, label: top.id === 'done' ? top.label : `${inGroup(tasks, top).length} ${top.label}` };
}

export function RoleProvisioning({
  tasks,
  onRetry,
  onComplete,
}: {
  tasks: ProvisioningTask[];
  onRetry: (tasks: ProvisioningTask[]) => void;
  onComplete: (task: ProvisioningTask) => void;
}) {
  const groups = GROUPS.map((g) => ({ ...g, tasks: inGroup(tasks, g) }));
  const filled = groups.filter((g) => g.tasks.length > 0);
  const retryable = tasks.filter(canRetry);
  return (
    <>
      <Card padding="sm">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <DonutChart
            size={36}
            thickness={4}
            legend={false}
            ariaLabel={filled.map((g) => `${g.tasks.length} ${g.label}`).join(', ')}
            segments={groups.map((g) => ({ label: g.label, value: g.tasks.length, color: g.color }))}
          />
          <dl className="flex min-w-0 flex-1 flex-wrap gap-x-10 gap-y-3">
            <Count label="Entitlements" value={tasks.length} />
            {[...groups]
              .reverse()
              // In Progress is rare, so it takes a place only when something is running.
              .filter((g) => g.id !== 'running' || g.tasks.length > 0)
              .map((g) => (
                <Count key={g.id} label={g.label} value={g.tasks.length} />
              ))}
          </dl>
          {retryable.length > 1 && (
            <Button variant="secondary" size="sm" startIcon={<ReplayOutlined sx={{ fontSize: 18 }} />} onClick={() => onRetry(retryable)}>
              Retry All Failed
            </Button>
          )}
        </div>
      </Card>

      {filled.map((g, i) => (
        <Accordion
          key={g.id}
          ground="subtle"
          padding="none"
          title={g.label}
          defaultOpen={i === 0}
          // The marks the request's own list uses for the same states.
          lead={<g.Icon aria-hidden className="shrink-0" sx={{ fontSize: 20, color: `var(--ds-color-status-${g.intent}-fill)` }} />}
          summary={`${g.tasks.length} ${g.tasks.length === 1 ? 'task' : 'tasks'}`}
        >
          <ul className="flex flex-col gap-2 px-3 pb-3">
            {g.tasks.map((t) => (
              <TaskRow key={t.id} task={t} group={g} onRetry={() => onRetry([t])} onComplete={() => onComplete(t)} />
            ))}
          </ul>
        </Accordion>
      ))}
    </>
  );
}

function Count({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-caption text-text-secondary">{label}</dt>
      <dd className="mt-0.5 text-body-sm-medium tabular-nums text-text-primary">{value}</dd>
    </div>
  );
}

function TaskRow({ task, group, onRetry, onComplete }: { task: ProvisioningTask; group: Group; onRetry: () => void; onComplete: () => void }) {
  const note = task.completion
    ? `Completed manually on ${formatDateTime(task.completion.at)}, with ${task.completion.evidence} as evidence.`
    : task.reason;
  return (
    <li className="flex items-center gap-3 rounded-md border border-border-subtle bg-surface px-4 py-3">
      <AppIcon app={task.applicationName} size={32} variant="outlined" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-body-sm-strong text-text-primary" title={task.entitlementName ?? undefined}>
          {task.entitlementName}
        </p>
        <p className="truncate text-caption text-text-secondary">
          {task.applicationName} · {task.reference}
          {task.attempts > 1 && ` · ${task.attempts} attempts`}
        </p>
        {note && (
          <p className="mt-1 text-caption text-text-primary">{note}</p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {canRetry(task) ? (
          <Button
            variant="secondary"
            size="sm"
            startIcon={<ReplayOutlined sx={{ fontSize: 18 }} />}
            aria-label={`Retry ${task.entitlementName}`}
            onClick={onRetry}
          >
            Retry
          </Button>
        ) : (
          <StatusChip intent={group.intent} label={task.status} />
        )}
        <Tooltip title="Open Provisioning Task">
          <a
            href={`/iga/provisioning-tasks?task=${encodeURIComponent(task.id)}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open provisioning task ${task.reference} in a new tab`}
            className="grid shrink-0 place-items-center rounded-md p-1.5 text-icon transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
          >
            <OpenInNewOutlined sx={{ fontSize: 16 }} />
          </a>
        </Tooltip>
        {canComplete(task) && (
          <Menu
            ariaLabel={`Actions for ${task.entitlementName}`}
            items={[{ label: 'Mark as Completed', icon: <CheckCircleOutline sx={{ fontSize: 18 }} />, onClick: onComplete }]}
          />
        )}
      </div>
    </li>
  );
}
