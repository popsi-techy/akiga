"use client";

import * as React from "react";
import BlockOutlined from "@mui/icons-material/BlockOutlined";
import CompareArrowsOutlined from "@mui/icons-material/CompareArrowsOutlined";
import CheckCircleOutline from "@mui/icons-material/CheckCircleOutline";
import ErrorOutline from "@mui/icons-material/ErrorOutline";
import HighlightOffOutlined from "@mui/icons-material/HighlightOffOutlined";
import HourglassEmptyOutlined from "@mui/icons-material/HourglassEmptyOutlined";
import InfoOutlined from "@mui/icons-material/InfoOutlined";
import ManageAccountsOutlined from "@mui/icons-material/ManageAccountsOutlined";
import RefreshOutlined from "@mui/icons-material/RefreshOutlined";
import ReplayOutlined from "@mui/icons-material/ReplayOutlined";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import ShieldOutlined from "@mui/icons-material/ShieldOutlined";
import SyncOutlined from "@mui/icons-material/SyncOutlined";
import TaskAltOutlined from "@mui/icons-material/TaskAltOutlined";
import WorkspacePremiumOutlined from "@mui/icons-material/WorkspacePremiumOutlined";
import {
  Button,
  CopyValue,
  DataTable,
  Drawer,
  FileAttachmentField,
  Modal,
  TextArea,
  type FileAttachment,
  FilterButton,
  FilterDrawer,
  Avatar,
  InfoBanner,
  InfoRow,
  InfoRowGroup,
  Section,
  Input,
  StatTile,
  StatusChip,
  StatusSummary,
  Tabs,
  Tooltip,
  useToast,
  type Column,
  type FilterGroup,
  type FilterSelection,
  type StatusIntent,
  type TabItem,
} from "@ds/components";
import { OobChangesQueue } from "@/components/product/out-of-band/OobChangesQueue";
import { listAllOobChanges, type OobChange } from "@/data/out-of-band";
import { useSetBreadcrumbs } from "@/lib/breadcrumb";
import { formatDateTime } from "@/lib/datetime";
import {
  DetailShell,
  EntityAvatar,
  infoIcon,
} from "@/components/product/directory";
import {
  WithRecordTip,
  IdentityTipFor,
  AccountTipFor,
  EntitlementTipFor,
  ApplicationTipFor,
} from "@/components/product/directory/RecordTips";
import { ApplicationCell } from "@/components/product/directory/appResources";
import {
  canComplete,
  canFail,
  canRetry,
  completeTask,
  failTask,
  listProvisioningTasks,
  retryTask,
  type ProvisioningTask,
  type TaskStatus,
} from "@/data/provisioning-tasks";

const STATUS_INTENT: Record<TaskStatus, StatusIntent> = {
  Pending: "info",
  "In Progress": "info",
  Provisioned: "success",
  Failed: "danger",
  Blocked: "warning",
  "Waiting on Prerequisite": "warning",
  Skipped: "neutral",
};

type PageTab = "tasks" | "out-of-band";

/**
 * The four counts that need someone, across both tabs. Each opens its tab with the table filtered
 * to it, so "manual and pending" is one click without being a tab of its own.
 */
const TILES: {
  id: string;
  label: string;
  icon: React.ReactNode;
  tone: "info" | "danger" | "warning";
  tab: PageTab;
  filters?: FilterSelection;
}[] = [
  {
    id: "manual-pending",
    label: "Manual Pending",
    icon: <HourglassEmptyOutlined />,
    tone: "info",
    tab: "tasks",
    filters: { mode: ["Manual"], status: ["Pending"] },
  },
  {
    id: "failed",
    label: "Failed",
    icon: <ErrorOutline />,
    tone: "danger",
    tab: "tasks",
    filters: { status: ["Failed"] },
  },
  {
    id: "blocked",
    label: "Blocked",
    icon: <BlockOutlined />,
    tone: "warning",
    tab: "tasks",
    filters: { status: ["Blocked"] },
  },
  {
    id: "out-of-band",
    label: "Out-of-Band",
    icon: <CompareArrowsOutlined />,
    tone: "warning",
    tab: "out-of-band",
  },
];

/** Every out-of-band change; defined here so the queue reads it once per refresh. */
const loadOobChanges = () => listAllOobChanges();

/**
 * Provisioning: the work in applications, on two tabs. Tasks lists every change the platform has to
 * make in an application and how far it got; Out-of-Band Changes lists the changes made directly in
 * an application, to accept or revert. The four tiles above count what needs someone across both. Each row says what is changed, for whom, where and why; a failed
 * automated task can be retried and a manual one marked completed from the row, and the drawer
 * explains a task in full, with its error in plain words.
 */
export function ProvisioningTasksPage() {
  const toast = useToast();
  const [tasks, setTasks] = React.useState<ProvisioningTask[] | null>(null);
  const [query, setQuery] = React.useState("");
  const [filters, setFilters] = React.useState<FilterSelection>({});
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [refreshing, setRefreshing] = React.useState(false);
  // The task being marked completed: a modal asks for the evidence first.
  const [completing, setCompleting] = React.useState<ProvisioningTask | null>(
    null,
  );
  // The task being marked failed: a modal asks for the reason.
  const [failing, setFailing] = React.useState<ProvisioningTask | null>(null);
  // The out-of-band change under review, opened from its task.
  const [tab, setTab] = React.useState<PageTab>("tasks");
  const [oob, setOob] = React.useState<OobChange[]>([]);
  // ?application= on the Out-of-Band tab (an application's Overview links here); remounts the queue.
  const [oobApp, setOobApp] = React.useState<string | undefined>();
  const [oobKey, setOobKey] = React.useState(0);
  // Set when the Out-of-Band card opened the tab: the list starts filtered to pending changes.
  const [oobPendingOnly, setOobPendingOnly] = React.useState(false);
  useSetBreadcrumbs([{ label: "Provisioning Tasks" }]);

  // Store-backed: read after mount.
  const load = React.useCallback(() => setTasks(listProvisioningTasks()), []);
  React.useEffect(load, [load]);
  // A link from elsewhere (an access request's timeline) names the task to open: ?task=<id>.
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("task");
    if (id) setOpenId(id);
    if (params.get("tab") === "out-of-band") {
      setTab("out-of-band");
      setOobApp(params.get("application") ?? undefined);
    }
    setOob(loadOobChanges());
  }, []);

  // A revert settles on its own a few seconds later, so look again until none is running.
  React.useEffect(() => {
    if (!tasks?.some((t) => t.outOfBand && t.status === "In Progress")) return;
    const timer = window.setTimeout(load, 6500);
    return () => window.clearTimeout(timer);
  }, [tasks, load]);

  // A change detected out of band lives on its own tab; only the work it causes (a revert) is a task.
  const all = (tasks ?? []).filter((t) => t.origin !== "Out-of-Band Change");
  const oobPending = oob.filter((c) => c.status === "open").length;
  const tileCount = (tile: (typeof TILES)[number]) =>
    tile.tab === "out-of-band"
      ? oobPending
      : all.filter(
          (t) =>
            (!tile.filters?.mode || tile.filters.mode.includes(t.mode)) &&
            (!tile.filters?.status || tile.filters.status.includes(t.status)),
        ).length;
  const sameFilters = (a: FilterSelection, b: FilterSelection = {}) => {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].every(
      (k) =>
        (a[k] ?? []).slice().sort().join() ===
        (b[k] ?? []).slice().sort().join(),
    );
  };
  const openTile = (tile: (typeof TILES)[number]) => {
    if (tile.tab === "out-of-band") {
      setOobApp(undefined);
      setOobPendingOnly(true);
      setOobKey((k) => k + 1);
      setTab("out-of-band");
      return;
    }
    setTab("tasks");
    load();
    // A second click on the tile that is already applied clears it.
    setFilters(sameFilters(filters, tile.filters) ? {} : (tile.filters ?? {}));
  };
  const pageTabs: TabItem[] = [
    { value: "tasks", label: "Provisioning Tasks", count: all.length },
    { value: "out-of-band", label: "Out-of-Band Changes", count: oob.length },
  ];

  const groups: FilterGroup[] = [
    {
      id: "application",
      label: "Application",
      options: [...new Set(all.map((t) => t.applicationName))]
        .sort()
        .map((n) => ({ id: n, label: n })),
    },
    {
      id: "status",
      label: "Status",
      options: (Object.keys(STATUS_INTENT) as TaskStatus[]).map((s) => ({
        id: s,
        label: s,
      })),
    },
    {
      id: "operation",
      label: "Operation",
      options: [...new Set(all.map((t) => t.operation))]
        .sort()
        .map((o) => ({ id: o, label: o })),
    },
    {
      id: "origin",
      label: "Origin",
      options: [...new Set(all.map((t) => t.origin))]
        .sort()
        .map((o) => ({ id: o, label: o })),
    },
    {
      id: "mode",
      label: "Mode",
      options: [
        { id: "Automated", label: "Auto" },
        { id: "Manual", label: "Manual" },
      ],
    },
  ];
  const filterCount = Object.values(filters).reduce(
    (n, ids) => n + ids.length,
    0,
  );
  const pick = (key: string, value: string) =>
    !filters[key]?.length || filters[key].includes(value);

  const q = query.trim().toLowerCase();
  const rows = all.filter(
    (t) =>
      pick("application", t.applicationName) &&
      pick("status", t.status) &&
      pick("operation", t.operation) &&
      pick("origin", t.origin) &&
      pick("mode", t.mode) &&
      (!q ||
        [
          t.origin,
          t.operation,
          t.identityName,
          t.accountName,
          t.entitlementName,
          t.licenseName,
          t.applicationName,
          t.reference,
        ].some((v) => v?.toLowerCase().includes(q))),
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
  const fail = (t: ProvisioningTask, reason: string) => {
    failTask(t, reason);
    load();
    setFailing(null);
    toast.success(`${t.operation} marked as failed.`);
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
      id: "task",
      header: "Task",
      width: 300,
      sortable: true,
      value: (t) => t.origin,
      render: (t) => (
        <span className="flex min-w-0 items-center gap-2.5">
          <Avatar name={t.origin} size="s" kind="entity" />
          <span className="min-w-0">
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate text-body-sm-medium text-text-primary">
                {t.origin}
              </span>
            </span>
            <span className="flex min-w-0 items-center gap-2 text-caption text-text-secondary">
              {/* The account the task changes; its user identity is in the drawer. */}
              {t.accountName && (
                <span className="flex min-w-0 items-center gap-1">
                  <ManageAccountsOutlined
                    sx={{ fontSize: 14 }}
                    className="shrink-0"
                    aria-label="Account"
                  />
                  <span className="truncate">{t.accountName}</span>
                </span>
              )}
              {t.entitlementName && (
                <span className="flex min-w-0 items-center gap-1">
                  <ShieldOutlined sx={{ fontSize: 14 }} className="shrink-0" />
                  <span className="truncate">{t.entitlementName}</span>
                </span>
              )}
              {t.licenseName && (
                <span className="flex min-w-0 items-center gap-1">
                  <WorkspacePremiumOutlined
                    sx={{ fontSize: 14 }}
                    className="shrink-0"
                    aria-label="License"
                  />
                  <span className="truncate">{t.licenseName}</span>
                </span>
              )}
            </span>
          </span>
        </span>
      ),
    },
    {
      id: "operation",
      header: "Operation",
      width: 220,
      sortable: true,
      value: (t) => t.operation,
      render: (t) => t.operation,
    },
    {
      id: "application",
      header: "Application",
      width: 190,
      sortable: true,
      value: (t) => t.applicationName,
      render: (t) => (
        <ApplicationCell id={t.applicationId} name={t.applicationName} />
      ),
    },
    {
      id: "created",
      header: "Created At",
      width: 190,
      sortable: true,
      value: (t) => t.createdAt,
      render: (t) => (
        <span className="text-text-secondary">
          {formatDateTime(t.createdAt)}
        </span>
      ),
    },
    {
      id: "mode",
      header: "Mode",
      width: 120,
      value: (t) => MODE_CHIP[t.mode].label,
      render: (t) => <ModeChip mode={t.mode} />,
    },
    {
      id: "status",
      header: "Status",
      width: 200,
      sortable: true,
      value: (t) => t.status,
      render: (t) => (
        <StatusChip intent={STATUS_INTENT[t.status]} label={t.status} />
      ),
    },
    {
      id: "actions",
      header: "Actions",
      width: 152,
      align: "right",
      render: (t) => (
        <div className="flex items-center justify-end gap-1">
          {canRetry(t) && (
            <Tooltip title="Retry">
              <Button
                variant="tertiary"
                size="sm"
                iconOnly
                aria-label={`Retry ${t.operation}`}
                onClick={() => retry(t)}
              >
                <ReplayOutlined sx={{ fontSize: 18 }} />
              </Button>
            </Tooltip>
          )}
          {canComplete(t) && (
            <Tooltip title="Mark as Completed">
              <Button
                variant="tertiary"
                size="sm"
                iconOnly
                aria-label={`Mark ${t.operation} as completed`}
                onClick={() => setCompleting(t)}
              >
                <CheckCircleOutline sx={{ fontSize: 18 }} color="success" />
              </Button>
            </Tooltip>
          )}
          {canFail(t) && (
            <Tooltip title="Mark as Failed">
              <Button
                variant="tertiary"
                size="sm"
                iconOnly
                aria-label={`Mark ${t.operation} as failed`}
                onClick={() => setFailing(t)}
              >
                <HighlightOffOutlined sx={{ fontSize: 18 }} color="error" />
              </Button>
            </Tooltip>
          )}
          <Tooltip title="View Details">
            <Button
              variant="tertiary"
              size="sm"
              iconOnly
              aria-label={`View details of ${t.operation}`}
              onClick={() => setOpenId(t.id)}
            >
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
      description="The changes made in applications, by the platform or directly, and how far each got."
      divided={false}
      // The summary cards open the page; the breadcrumb already names it.
      hideTitle
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="mb-4 grid shrink-0 grid-cols-2 gap-3 lg:grid-cols-4">
          {TILES.map((tile) => (
            <StatTile
              key={tile.id}
              label={tile.label}
              value={tasks ? tileCount(tile) : "—"}
              icon={tile.icon}
              tone={tile.tone}
              onClick={() => openTile(tile)}
            />
          ))}
        </div>

        <div className="mb-4 shrink-0">
          <Tabs
            items={pageTabs}
            value={tab}
            onChange={(v) => {
              setTab(v as PageTab);
              // A revert decided on the other tab adds a task.
              if (v === "tasks") load();
            }}
            aria-label="Provisioning"
          />
        </div>

        {tab === "out-of-band" ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <OobChangesQueue
              key={oobKey}
              hideHeader
              title="Out-of-Band Changes"
              lead=""
              noun="Changes"
              pendingMessage="Changes made directly in an application appear here after its next sync."
              completedMessage="Changes that were accepted or reverted appear here."

              applicationId={oobApp}
              load={loadOobChanges}
              onItemsChange={setOob}
              pendingOnly={oobPendingOnly}
            />
          </div>
        ) : (
          <>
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
              <FilterButton
                count={filterCount}
                onClick={() => setFilterOpen(true)}
              />
              <div className="ml-auto">
                <Button
                  variant="secondary"
                  startIcon={
                    <RefreshOutlined
                      className={refreshing ? "animate-spin" : undefined}
                    />
                  }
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
                emptyTitle={
                  all.length ? "No Matching Tasks" : "No Provisioning Tasks"
                }
                emptyMessage={
                  all.length
                    ? "Try a different search or clear the filters."
                    : "Changes the platform makes in applications appear here."
                }
              />
            </div>
          </>
        )}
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
          onFail={() => setFailing(open)}
        />
      )}

      {completing && (
        <CompleteTaskModal
          task={completing}
          onClose={() => setCompleting(null)}
          onConfirm={(evidence, note) => complete(completing, evidence, note)}
        />
      )}

      {failing && (
        <FailTaskModal
          task={failing}
          onClose={() => setFailing(null)}
          onConfirm={(reason) => fail(failing, reason)}
        />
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
  onFail,
}: {
  task: ProvisioningTask;
  onClose: () => void;
  onRetry: () => void;
  onComplete: () => void;
  onFail: () => void;
}) {
  const tone: "danger" | "warning" | "info" =
    task.status === "Failed"
      ? "danger"
      : task.status === "Blocked" || task.status === "Waiting on Prerequisite"
        ? "warning"
        : "info";
  const heading = drawerHeading(task);
  return (
    <Drawer
      open
      onClose={onClose}
      width={640}
      icon={<TaskAltOutlined />}
      // The task's ID beside the job, copyable (ADR-0065), as other drawers carry their reference.
      title={
        <span className="inline-flex min-w-0 flex-wrap items-center gap-x-2">
          <span>{heading.title}</span>
          <CopyValue
            value={task.reference}
            label="Reference"
            textClassName="text-caption text-text-tertiary"
          />
        </span>
      }
      subtitle={heading.subtitle}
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
          {canFail(task) && (
            <Button
              variant="secondary"
              startIcon={<HighlightOffOutlined />}
              onClick={onFail}
            >
              Mark as Failed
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
      <>
        {/* Where it stands first, then what it changes. */}
        <StatusSummary
          at={formatDateTime(task.updatedAt)}
          note={task.attempts > 1 ? `${task.attempts} attempts` : undefined}
          status={
            <StatusChip
              intent={STATUS_INTENT[task.status]}
              label={task.status}
            />
          }
        >
          {task.reason && (
            <InfoBanner
              tone={tone}
              layout="stacked"
              description={task.reason}
            />
          )}
          {task.completion && (
            <InfoBanner
              tone="success"
              layout="stacked"
              title="Completed by Hand"
              description={`Marked as completed ${formatDateTime(task.completion.at)}, with ${task.completion.evidence} as evidence.${
                task.completion.note
                  ? ` Justification: ${task.completion.note}`
                  : ""
              }`}
            />
          )}
          {task.status === "In Progress" && (
            <p className="flex items-center gap-1.5 text-body-sm text-text-secondary">
              <SyncOutlined
                sx={{ fontSize: 16 }}
                className="animate-spin text-icon"
                aria-hidden
              />
              The connector is applying the change in {task.applicationName}.
            </p>
          )}
        </StatusSummary>

        {/* A heading over the outlined rows: the record's fields, read top to bottom. */}
        <Section title="Details" boxed>
          <div className="px-4">
            <InfoRowGroup>
              {/* What changes, where, for whom, then why and how (provisioning work-item convention). */}
              <InfoRow
                icon={infoIcon.type}
                label="Operation"
                value={task.operation}
              />
              {task.entitlementName && (
                <InfoRow
                  icon={infoIcon.entitlement}
                  label="Entitlement"
                  value={
                    <WithAvatar
                      kind="entitlement"
                      name={task.entitlementName}
                      task={task}
                    />
                  }
                />
              )}
              {task.licenseName && (
                <InfoRow
                  icon={infoIcon.license}
                  label="License"
                  value={task.licenseName}
                />
              )}
              <InfoRow
                icon={infoIcon.application}
                label="Application"
                value={
                  <WithRecordTip
                    tip={<ApplicationTipFor id={task.applicationId} />}
                  >
                    <ApplicationCell
                      id={task.applicationId}
                      name={task.applicationName}
                    />
                  </WithRecordTip>
                }
              />
              {/* A new entitlement belongs to no account yet. */}
              {task.accountName && (
                <InfoRow
                  icon={infoIcon.person}
                  label="User Identity"
                  value={
                    task.identityName ? (
                      <WithAvatar
                        kind="user"
                        name={task.identityName}
                        task={task}
                      />
                    ) : (
                      "Not Linked"
                    )
                  }
                />
              )}
              {task.accountName && (
                <InfoRow
                  icon={infoIcon.account}
                  label="Account"
                  value={
                    <WithAvatar
                      kind="account"
                      name={task.accountName}
                      task={task}
                    />
                  }
                />
              )}
              <InfoRow
                icon={infoIcon.policy}
                label="Task"
                value={task.origin}
              />
              <InfoRow
                icon={infoIcon.reviewer}
                label="Mode"
                value={<ModeChip mode={task.mode} />}
              />
              <InfoRow
                icon={infoIcon.created}
                label="Created At"
                value={formatDateTime(task.createdAt)}
              />
            </InfoRowGroup>
          </div>
        </Section>
      </>
    </Drawer>
  );
}

/**
 * Marking a task completed by hand needs proof: a screenshot of the change in the application is
 * required, a justification is optional. Without the screenshot an auditor has only someone's word for it.
 */
export function CompleteTaskModal({
  task,
  onClose,
  onConfirm,
}: {
  task: SummaryTask;
  onClose: () => void;
  onConfirm: (evidence: string, note: string) => void;
}) {
  const [files, setFiles] = React.useState<FileAttachment[]>([]);
  const [note, setNote] = React.useState("");
  const evidence = files[0];
  return (
    <Modal
      open
      onClose={onClose}
      width={560}
      icon={<CheckCircleOutline />}
      title="Mark as Completed"
      subtitle="Confirm that the change was made manually in the application."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Tooltip
            title={evidence ? "" : "Attach the evidence screenshot first"}
          >
            <span className="inline-flex">
              <Button
                startIcon={<CheckCircleOutline />}
                disabled={!evidence}
                onClick={() => evidence && onConfirm(evidence.name, note)}
              >
                Mark as Completed
              </Button>
            </span>
          </Tooltip>
        </>
      }
    >
      <>
        <TaskBasicDetails task={task} />
        <FileAttachmentField
          label="Evidence Screenshot *"
          hint="A screenshot of the change in the application."
          kinds={["image"]}
          maxFiles={1}
          maxBytes={5 * 1024 * 1024}
          files={files}
          onChange={(next) => {
            setFiles(next);
          }}
        />
        <TextArea
          label="Justification"
          rows={3}
          placeholder="Add a justification e.g. Assigned in the admin console"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </>
    </Modal>
  );
}

/**
 * Marking a manual task failed says why: a justification is required and shows on the task. No
 * evidence screenshot, since there is no change in the application to show.
 */
function FailTaskModal({
  task,
  onClose,
  onConfirm,
}: {
  task: ProvisioningTask;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = React.useState("");
  const ready = reason.trim().length > 0;
  return (
    <Modal
      open
      onClose={onClose}
      width={560}
      icon={<HighlightOffOutlined />}
      title="Mark as Failed"
      subtitle="Record that the change could not be made in the application."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Tooltip title={ready ? "" : "Add the justification first"}>
            <span className="inline-flex">
              <Button
                variant="danger"
                startIcon={<HighlightOffOutlined />}
                disabled={!ready}
                onClick={() => ready && onConfirm(reason)}
              >
                Mark as Failed
              </Button>
            </span>
          </Tooltip>
        </>
      }
    >
      <>
        <TaskBasicDetails task={task} />
        <TextArea
          label="Justification *"
          rows={3}
          placeholder="Add a justification e.g. The account is locked in the application"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </>
    </Modal>
  );
}

/** Auto runs through the connector (info blue); Manual waits on a person (neutral). */
const MODE_CHIP: Record<
  ProvisioningTask["mode"],
  { label: string; intent: StatusIntent }
> = {
  Automated: { label: "Auto", intent: "info" },
  Manual: { label: "Manual", intent: "neutral" },
};

function ModeChip({ mode }: { mode: ProvisioningTask["mode"] }) {
  return (
    <StatusChip
      dot={false}
      intent={MODE_CHIP[mode].intent}
      label={MODE_CHIP[mode].label}
    />
  );
}

/**
 * The drawer's title says what the administrator does here; the subtitle says how (ADR-0088).
 * Three jobs: complete a pending manual change, resolve a failed one, or review where one stands.
 */
function drawerHeading(task: ProvisioningTask): {
  title: string;
  subtitle: string;
} {
  const app = task.applicationName;
  if (task.status === "Failed") {
    return {
      title: "Resolve Provisioning Task",
      subtitle: canRetry(task)
        ? `The change did not go through in ${app}. Retry it, or make it manually and mark it as completed.`
        : `The change could not be made in ${app}. Make it manually, then mark it as completed.`,
    };
  }
  if (canComplete(task)) {
    return {
      title: "Complete Provisioning Task",
      subtitle: `Make this change manually in ${app}, then mark it as completed or failed.`,
    };
  }
  return {
    title: "Review Provisioning Task",
    subtitle: `See where this change stands in ${app} and what it changes.`,
  };
}

type SummaryTask = Pick<
  ProvisioningTask,
  | "origin"
  | "operation"
  | "identityName"
  | "accountName"
  | "accountId"
  | "entitlementName"
  | "applicationId"
  | "applicationName"
>;

/** What the modal acts on: the task, the operation, and the entitlement it changes, or the account when it changes no entitlement. */
function TaskBasicDetails({ task }: { task: SummaryTask }) {
  return (
    <Section title="Basic Details" boxed>
      <div className="px-4">
        <InfoRowGroup>
          <InfoRow icon={infoIcon.policy} label="Task" value={task.origin} />
          <InfoRow
            icon={infoIcon.type}
            label="Operation"
            value={task.operation}
          />
          {task.entitlementName ? (
            <InfoRow
              icon={infoIcon.entitlement}
              label="Entitlement"
              value={
                <WithAvatar
                  kind="entitlement"
                  name={task.entitlementName}
                  task={task}
                />
              }
            />
          ) : (
            <InfoRow
              icon={infoIcon.account}
              label="Account"
              value={
                <WithAvatar
                  kind="account"
                  name={task.accountName}
                  task={task}
                />
              }
            />
          )}
        </InfoRowGroup>
      </div>
    </Section>
  );
}

/** A name led by its entity avatar, as the value of a details row, with the record's hover card beside it. */
function WithAvatar({
  kind,
  name,
  task,
}: {
  kind: "user" | "account" | "entitlement";
  name: string;
  task: SummaryTask;
}) {
  const tip =
    kind === "user" ? (
      <IdentityTipFor name={name} />
    ) : kind === "account" ? (
      <AccountTipFor
        id={task.accountId || null}
        name={name}
        applicationId={task.applicationId}
      />
    ) : (
      <EntitlementTipFor name={name} applicationId={task.applicationId} />
    );
  return (
    <WithRecordTip tip={tip}>
      <span className="flex min-w-0 items-center gap-2">
        <EntityAvatar kind={kind} name={name} />
        <span className="truncate">{name}</span>
      </span>
    </WithRecordTip>
  );
}
