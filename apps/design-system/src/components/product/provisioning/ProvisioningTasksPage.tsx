'use client';

import * as React from 'react';
import AccessTimeOutlined from '@mui/icons-material/AccessTimeOutlined';
// Card headers take filled icons only (check:icons).
import Assignment from '@mui/icons-material/Assignment';
import Info from '@mui/icons-material/Info';
import BlockOutlined from '@mui/icons-material/BlockOutlined';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import HourglassEmptyOutlined from '@mui/icons-material/HourglassEmptyOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import RefreshOutlined from '@mui/icons-material/RefreshOutlined';
import ReplayOutlined from '@mui/icons-material/ReplayOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import SyncOutlined from '@mui/icons-material/SyncOutlined';
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined';
import {
  Button,
  Card,
  DataTable,
  Drawer,
  FileAttachmentField,
  Modal,
  TextArea,
  type FileAttachment,
  FilterButton,
  FilterDrawer,
  IconTile,
  InfoBanner,
  InfoRow,
  InfoRowGroup,
  Input,
  StatTile,
  StatusChip,
  Tooltip,
  useToast,
  type Column,
  type FilterGroup,
  type FilterSelection,
  type StatusIntent,
} from '@ds/components';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { formatDateTime } from '@/lib/datetime';
import { DetailShell, infoIcon } from '@/components/product/directory';
import { ApplicationCell } from '@/components/product/directory/appResources';
import {
  OPEN_STATUSES,
  canComplete,
  canRetry,
  completeTask,
  listProvisioningTasks,
  retryTask,
  type ProvisioningTask,
  type TaskStatus,
} from '@/data/provisioning-tasks';

const STATUS_INTENT: Record<TaskStatus, StatusIntent> = {
  Pending: 'info',
  'In Progress': 'info',
  Provisioned: 'success',
  Failed: 'danger',
  Blocked: 'warning',
  'Waiting on Prerequisite': 'warning',
  Skipped: 'neutral',
};

/** The four counts that need someone, each a quick filter on the table. */
const TILES: { status: TaskStatus; label: string; icon: React.ReactNode; tone: 'info' | 'danger' | 'warning' }[] = [
  { status: 'Pending', label: 'Pending', icon: <HourglassEmptyOutlined />, tone: 'info' },
  { status: 'Failed', label: 'Failed', icon: <ErrorOutline />, tone: 'danger' },
  { status: 'Waiting on Prerequisite', label: 'Waiting on Prerequisite', icon: <AccessTimeOutlined />, tone: 'warning' },
  { status: 'Blocked', label: 'Blocked', icon: <BlockOutlined />, tone: 'warning' },
];

/**
 * Provisioning Tasks: every change IGA has to make in an application, and how far it got.
 *
 * The four tiles count what needs someone (pending, failed, waiting on another task, blocked) and
 * filter the table to it. Each row says what is changed, for whom, where and why; a failed
 * automated task can be retried and a manual one marked completed from the row, and the drawer
 * explains a task in full, with its error in plain words.
 */
export function ProvisioningTasksPage() {
  const toast = useToast();
  const [tasks, setTasks] = React.useState<ProvisioningTask[] | null>(null);
  const [query, setQuery] = React.useState('');
  const [filters, setFilters] = React.useState<FilterSelection>({});
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [refreshing, setRefreshing] = React.useState(false);
  // The task being marked completed: a modal asks for the evidence first.
  const [completing, setCompleting] = React.useState<ProvisioningTask | null>(null);
  useSetBreadcrumbs([{ label: 'Provisioning Tasks' }]);

  // Store-backed: read after mount.
  const load = React.useCallback(() => setTasks(listProvisioningTasks()), []);
  React.useEffect(load, [load]);
  // A link from elsewhere (an access request's timeline) names the task to open: ?task=<id>.
  React.useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('task');
    if (id) setOpenId(id);
  }, []);

  const all = tasks ?? [];
  const count = (s: TaskStatus) => all.filter((t) => t.status === s).length;
  const statusFilter = filters.status ?? [];
  const toggleTile = (s: TaskStatus) =>
    setFilters({ ...filters, status: statusFilter.length === 1 && statusFilter[0] === s ? [] : [s] });

  const groups: FilterGroup[] = [
    {
      id: 'application',
      label: 'Application',
      options: [...new Set(all.map((t) => t.applicationName))].sort().map((n) => ({ id: n, label: n })),
    },
    { id: 'status', label: 'Status', options: (Object.keys(STATUS_INTENT) as TaskStatus[]).map((s) => ({ id: s, label: s })) },
    { id: 'operation', label: 'Operation', options: [...new Set(all.map((t) => t.operation))].sort().map((o) => ({ id: o, label: o })) },
    { id: 'origin', label: 'Origin', options: [...new Set(all.map((t) => t.origin))].sort().map((o) => ({ id: o, label: o })) },
    { id: 'mode', label: 'Mode', options: [{ id: 'Automated', label: 'Automated' }, { id: 'Manual', label: 'Manual' }] },
  ];
  const filterCount = Object.values(filters).reduce((n, ids) => n + ids.length, 0);
  const pick = (key: string, value: string) => !(filters[key]?.length) || filters[key].includes(value);

  const q = query.trim().toLowerCase();
  const rows = all.filter(
    (t) =>
      pick('application', t.applicationName) &&
      pick('status', t.status) &&
      pick('operation', t.operation) &&
      pick('origin', t.origin) &&
      pick('mode', t.mode) &&
      (!q ||
        [t.origin, t.operation, t.identityName, t.accountName, t.entitlementName, t.applicationName, t.reference].some((v) =>
          v?.toLowerCase().includes(q),
        )),
  );

  const retry = (t: ProvisioningTask) => {
    retryTask(t);
    load();
    toast.success(`${t.operation} provisioned in ${t.applicationName}.`);
  };
  const complete = (t: ProvisioningTask, evidence: string, note: string) => {
    completeTask(t, evidence, note);
    load();
    setCompleting(null);
    toast.success(`${t.operation} marked as completed.`);
  };
  const refresh = () => {
    setRefreshing(true);
    window.setTimeout(() => {
      load();
      setRefreshing(false);
    }, 600);
  };

  const columns: Column<ProvisioningTask>[] = [
    {
      id: 'task',
      header: 'Task',
      width: 280,
      sortable: true,
      value: (t) => t.origin,
      render: (t) => (
        <span className="flex min-w-0 items-center gap-2.5">
          <IconTile icon={<TaskAltOutlined />} size="sm" />
          <span className="min-w-0">
            <span className="block truncate">{t.origin}</span>
            <span className="block truncate text-caption text-text-secondary">
              {t.identityName ?? t.accountName}
              {t.entitlementName ? ` · ${t.entitlementName}` : ''}
            </span>
          </span>
        </span>
      ),
    },
    { id: 'operation', header: 'Operation', width: 220, sortable: true, value: (t) => t.operation, render: (t) => t.operation },
    {
      id: 'application',
      header: 'Application',
      width: 190,
      sortable: true,
      value: (t) => t.applicationName,
      render: (t) => <ApplicationCell id={t.applicationId} name={t.applicationName} />,
    },
    {
      id: 'created',
      header: 'Created At',
      width: 190,
      sortable: true,
      value: (t) => t.createdAt,
      render: (t) => <span className="text-text-secondary">{formatDateTime(t.createdAt)}</span>,
    },
    {
      id: 'mode',
      header: 'Mode',
      width: 120,
      value: (t) => t.mode,
      render: (t) => <StatusChip dot={false} intent="neutral" label={t.mode} />,
    },
    {
      id: 'status',
      header: 'Status',
      width: 200,
      sortable: true,
      value: (t) => t.status,
      render: (t) => <StatusChip intent={STATUS_INTENT[t.status]} label={t.status} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      width: 132,
      align: 'right',
      render: (t) => (
        <div className="flex items-center justify-end gap-1">
          {canRetry(t) && (
            <Tooltip title="Retry">
              <Button variant="tertiary" size="sm" iconOnly aria-label={`Retry ${t.operation}`} onClick={() => retry(t)}>
                <ReplayOutlined sx={{ fontSize: 18 }} />
              </Button>
            </Tooltip>
          )}
          {canComplete(t) && (
            <Tooltip title="Mark as Completed">
              <Button variant="tertiary" size="sm" iconOnly aria-label={`Mark ${t.operation} as completed`} onClick={() => setCompleting(t)}>
                <CheckCircleOutline sx={{ fontSize: 18 }} />
              </Button>
            </Tooltip>
          )}
          <Tooltip title="View Details">
            <Button variant="tertiary" size="sm" iconOnly aria-label={`View details of ${t.operation}`} onClick={() => setOpenId(t.id)}>
              <InfoOutlined sx={{ fontSize: 18 }} />
            </Button>
          </Tooltip>
        </div>
      ),
    },
  ];

  const open = all.find((t) => t.id === openId) ?? null;

  return (
    <DetailShell
      title="Provisioning Tasks"
      description="Changes IGA makes in applications, from workflows, access requests and access reviews, and how far each got."
      divided={false}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="mb-4 grid shrink-0 grid-cols-2 gap-3 lg:grid-cols-4">
          {TILES.map((tile) => (
            <StatTile
              key={tile.status}
              label={tile.label}
              value={tasks ? count(tile.status) : '—'}
              icon={tile.icon}
              tone={tile.tone}
              onClick={() => toggleTile(tile.status)}
            />
          ))}
        </div>

        <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
          <div className="min-w-[220px] max-w-sm flex-1">
            <Input
              size="sm"
              placeholder="Search tasks e.g. Leaver Workflow"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
              aria-label="Search Tasks"
            />
          </div>
          <FilterButton count={filterCount} onClick={() => setFilterOpen(true)} />
          <div className="ml-auto">
            <Button
              variant="secondary"
              startIcon={<RefreshOutlined className={refreshing ? 'animate-spin' : undefined} />}
              onClick={refresh}
              disabled={refreshing}
            >
              Refresh
            </Button>
          </div>
        </div>

        <div className="relative flex min-h-0 flex-1 flex-col">
          <DataTable
            layout="fixed"
            columns={columns}
            rows={rows}
            loading={!tasks}
            fillHeight
            onRowClick={(t) => setOpenId(t.id)}
            emptyTitle={all.length ? 'No Matching Tasks' : 'No Provisioning Tasks'}
            emptyMessage={all.length ? 'Try a different search or clear the filters.' : 'Changes IGA makes in applications appear here.'}
          />
        </div>
      </div>

      <FilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        groups={groups}
        value={filters}
        onApply={setFilters}
        title="Filter Provisioning Tasks"
        subtitle="Narrow the tasks by application, status, operation, origin or mode."
      />

      {open && (
        <TaskDrawer
          task={open}
          onClose={() => setOpenId(null)}
          onRetry={() => retry(open)}
          onComplete={() => setCompleting(open)}
        />
      )}

      {completing && (
        <CompleteTaskModal task={completing} onClose={() => setCompleting(null)} onConfirm={(evidence, note) => complete(completing, evidence, note)} />
      )}
    </DetailShell>
  );
}

/** One task in full: where it stands and why, then what it changes, for whom, where. */
function TaskDrawer({
  task,
  onClose,
  onRetry,
  onComplete,
}: {
  task: ProvisioningTask;
  onClose: () => void;
  onRetry: () => void;
  onComplete: () => void;
}) {
  const tone: 'danger' | 'warning' | 'info' =
    task.status === 'Failed' ? 'danger' : task.status === 'Blocked' || task.status === 'Waiting on Prerequisite' ? 'warning' : 'info';
  return (
    <Drawer
      open
      onClose={onClose}
      width={560}
      icon={<TaskAltOutlined />}
      title={task.operation}
      subtitle={`${task.reference} · ${task.origin}`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          {canRetry(task) && (
            <Button startIcon={<ReplayOutlined />} onClick={onRetry}>
              Retry
            </Button>
          )}
          {canComplete(task) && (
            <Button startIcon={<CheckCircleOutline />} onClick={onComplete}>
              Mark as Completed
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-5">
        {/* Two cards, as on every detail drawer: where it stands, then what it changes. */}
        <Card title="Status" icon={<Info />} action={<StatusChip intent={STATUS_INTENT[task.status]} label={task.status} />}>
          <p className="text-body-sm text-text-secondary">
            Last updated {formatDateTime(task.updatedAt)} · {task.attempts} attempt{task.attempts === 1 ? '' : 's'}
          </p>
          {task.reason && (
            <div className="mt-3">
              <InfoBanner tone={tone} layout="stacked" description={task.reason} />
            </div>
          )}
          {task.completion && (
            <div className="mt-3">
              <InfoBanner
                tone="success"
                layout="stacked"
                title="Completed by Hand"
                description={`Marked as completed ${formatDateTime(task.completion.at)}, with ${task.completion.evidence} as evidence.${
                  task.completion.note ? ` Note: ${task.completion.note}` : ''
                }`}
              />
            </div>
          )}
          {task.status === 'In Progress' && (
            <p className="mt-3 flex items-center gap-1.5 text-body-sm text-text-secondary">
              <SyncOutlined sx={{ fontSize: 16 }} className="animate-spin text-icon" aria-hidden />
              The connector is applying the change in {task.applicationName}.
            </p>
          )}
        </Card>

        <Card title="Details" icon={<Assignment />} padding="none">
          <InfoRowGroup>
            <InfoRow icon={infoIcon.person} label="User Identity" value={task.identityName ?? 'Not Linked'} />
            <InfoRow icon={infoIcon.account} label="Account" value={task.accountName} />
            {task.entitlementName && <InfoRow icon={infoIcon.entitlement} label="Entitlement" value={task.entitlementName} />}
            <InfoRow icon={infoIcon.application} label="Application" value={<ApplicationCell id={task.applicationId} name={task.applicationName} />} />
            <InfoRow icon={infoIcon.policy} label="Origin" value={task.origin} />
            <InfoRow icon={infoIcon.reviewer} label="Mode" value={task.mode} />
            <InfoRow icon={infoIcon.created} label="Created At" value={formatDateTime(task.createdAt)} />
          </InfoRowGroup>
        </Card>
      </div>
    </Drawer>
  );
}

/**
 * Marking a task completed by hand needs proof: a screenshot of the change in the application is
 * required, a note is optional. Without the screenshot an auditor has only someone's word for it.
 */
export function CompleteTaskModal({
  task,
  onClose,
  onConfirm,
}: {
  task: Pick<ProvisioningTask, 'operation' | 'identityName' | 'accountName' | 'entitlementName' | 'applicationName'>;
  onClose: () => void;
  onConfirm: (evidence: string, note: string) => void;
}) {
  const [files, setFiles] = React.useState<FileAttachment[]>([]);
  const [note, setNote] = React.useState('');
  const evidence = files[0];
  return (
    <Modal
      open
      onClose={onClose}
      width={560}
      icon={<CheckCircleOutline />}
      title="Mark as Completed"
      subtitle="Confirm that the change was made by hand in the application."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Tooltip title={evidence ? '' : 'Attach the evidence screenshot first'}>
            <span className="inline-flex">
              <Button startIcon={<CheckCircleOutline />} disabled={!evidence} onClick={() => evidence && onConfirm(evidence.name, note)}>
                Mark as Completed
              </Button>
            </span>
          </Tooltip>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-md bg-subtle px-4 py-3">
          <p className="text-body-sm-strong text-text-primary">{task.operation}</p>
          <p className="mt-0.5 text-body-sm text-text-secondary">
            {task.identityName ?? task.accountName}
            {task.entitlementName ? ` · ${task.entitlementName}` : ''} · {task.applicationName}
          </p>
        </div>
        <FileAttachmentField
          label="Evidence Screenshot *"
          hint="A screenshot of the change in the application."
          kinds={['image']}
          maxFiles={1}
          maxBytes={5 * 1024 * 1024}
          files={files}
          onChange={(next) => {
            setFiles(next);
          }}
        />
        <TextArea
          label="Notes"
          rows={3}
          placeholder="Add a note e.g. Assigned in the admin console"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>
    </Modal>
  );
}
