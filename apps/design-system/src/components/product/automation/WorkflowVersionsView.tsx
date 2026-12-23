'use client';

import * as React from 'react';
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import { Accordion, Button, Dialog, IconTile, Menu, Modal, StatusChip, type StatusIntent, useToast } from '@ds/components';
import type { AutomationWorkflow } from '@/data/automation-types';
import {
  activateWorkflowVersion,
  deleteWorkflowVersion,
  listWorkflowVersions,
  type WorkflowVersion,
  type WorkflowVersionStatus,
} from '@/data/workflow-versions';
import { formatDateTime } from '@/lib/datetime';
import { WorkflowFlowPreview } from './WorkflowFlowPreview';

const STATUS: Record<WorkflowVersionStatus, { label: string; intent: StatusIntent }> = {
  active: { label: 'Active', intent: 'success' },
  draft: { label: 'Draft', intent: 'warning' },
  inactive: { label: 'Inactive', intent: 'neutral' },
};

const versionName = (v: WorkflowVersion) => `Version ${v.number}`;
/** A version's flow, read as a workflow so the preview can draw it. */
const asWorkflow = (wf: AutomationWorkflow, v: WorkflowVersion): AutomationWorkflow => ({ ...wf, event: v.event, root: v.root });

/** The version that runs: what it is, when it went live, and what you can do with it. */
function ActiveVersionPanel({
  version,
  live,
  onEdit,
  onActivate,
}: {
  version: WorkflowVersion;
  live: boolean;
  onEdit: () => void;
  onActivate: () => void;
}) {
  const facts = [
    { label: 'Activated On', value: version.activatedAt ? formatDateTime(version.activatedAt) : 'Never' },
    { label: 'Created On', value: formatDateTime(version.createdAt) },
    { label: 'Last Updated', value: formatDateTime(version.updatedAt) },
  ];

  return (
    <div className="min-w-0 px-1 py-1">
      <header className="flex items-center gap-3">
        <IconTile icon={<AccountTreeOutlined />} tone="brand" size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-h5 text-text-primary">{versionName(version)}</h2>
            <StatusChip
              intent={live ? 'success' : 'neutral'}
              label={live ? 'Active' : version.status === 'active' ? 'Deactivated' : STATUS[version.status].label}
            />
          </div>
          <dl className="mt-0.5 flex flex-wrap items-center gap-y-1 text-body-sm">
            {facts.map((f, i) => (
              <React.Fragment key={f.label}>
                {i > 0 && <span aria-hidden className="mx-2.5 h-1 w-1 shrink-0 rounded-full bg-icon-subtle" />}
                <div className="flex gap-1 whitespace-nowrap">
                  <dt className="text-text-tertiary">{f.label}</dt>
                  <dd className="text-text-primary">{f.value}</dd>
                </div>
              </React.Fragment>
            ))}
          </dl>
        </div>
        {live ? (
          <Button startIcon={<EditOutlined />} onClick={onEdit}>
            Edit
          </Button>
        ) : (
          <div className="flex shrink-0 items-center gap-2">
            <Button variant="secondary" startIcon={<EditOutlined />} onClick={onEdit}>
              Edit
            </Button>
            <Button onClick={onActivate}>Activate</Button>
          </div>
        )}
      </header>
    </div>
  );
}

/**
 * The Workflow tab: the version that runs, in full, and every other version folded away below it.
 *
 * The page is about what runs today, so the Active version owns the first view: its flow, its
 * trigger and when it went live. Drafts and versions that ran before are history a reader goes
 * looking for — to check what changed or roll back — so they sit in one collapsed section, each
 * a card with its status and the actions that apply to it (view, activate, edit, delete).
 */
export function WorkflowVersionsView({
  workflow,
  onWorkflowChange,
  onEdit,
}: {
  workflow: AutomationWorkflow;
  onWorkflowChange: (wf: AutomationWorkflow) => void;
  onEdit: () => void;
}) {
  const toast = useToast();
  const [versions, setVersions] = React.useState<WorkflowVersion[] | null>(null);
  const [viewing, setViewing] = React.useState<WorkflowVersion | null>(null);
  const [activating, setActivating] = React.useState<WorkflowVersion | null>(null);
  const [deleting, setDeleting] = React.useState<WorkflowVersion | null>(null);
  const othersRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => setVersions(listWorkflowVersions(workflow)), [workflow.id]);

  if (!versions) return null;

  const running = workflow.status === 'active';
  const flagged = versions.find((v) => v.status === 'active');
  // Shown on top: the version that runs; with none, the newest, so the page still shows a flow.
  const top = flagged ?? versions[0];
  const others = versions.filter((v) => v !== top);
  const drafts = others.filter((v) => v.status === 'draft').length;
  const inactive = others.length - drafts;
  const topLive = running && top?.status === 'active';

  const confirmActivate = () => {
    if (!activating) return;
    const { workflow: next, versions: list } = activateWorkflowVersion(workflow, activating.id);
    setVersions(list);
    onWorkflowChange(next);
    toast.success(`${versionName(activating)} is now active.`);
    setActivating(null);
    setViewing(null);
  };
  const confirmDelete = () => {
    if (!deleting) return;
    setVersions(deleteWorkflowVersion(workflow, deleting.id));
    toast.success(`${versionName(deleting)} deleted.`);
    setDeleting(null);
    setViewing(null);
  };

  return (
    <div className="flex flex-col gap-4 pb-5">
      {/* The version that runs: what it is and when it went live on the left, its flow inset on the right. */}
      <section aria-label="Active Version" className="grid min-w-0 gap-3 overflow-hidden rounded-lg border border-border bg-surface p-3">
        {top ? (
          <ActiveVersionPanel version={top} live={topLive} onEdit={onEdit} onActivate={() => setActivating(top)} />
        ) : (
          <div className="grid place-items-center p-6 text-body-sm text-text-secondary">This workflow has no versions yet.</div>
        )}
        <div className="h-[max(362px,calc(100vh-358px))] overflow-hidden rounded-md border border-border-subtle">
          <WorkflowFlowPreview workflow={top ? asWorkflow(workflow, top) : workflow} onExpand={top ? () => setViewing(top) : undefined} />
        </div>
      </section>

      {/* Every other version, folded away: history a reader opens when they need it. */}
      {others.length > 0 && (
        <div ref={othersRef}>
          <Accordion
            icon={<HistoryOutlined />}
            onOpenChange={(open) => {
              if (open)
                requestAnimationFrame(() =>
                  othersRef.current?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'nearest',
                  }),
                );
            }}
            title="Other Versions"
            count={others.length}
            description={
              topLive && top
                ? `Drafts and versions that ran before. Activating one replaces ${versionName(top)}.`
                : 'Drafts and versions that ran before.'
            }
            summary={
              <>
                {drafts > 0 && <StatusChip intent={STATUS.draft.intent} label={`${drafts} ${drafts === 1 ? 'Draft' : 'Drafts'}`} />}
                {inactive > 0 && <StatusChip intent={STATUS.inactive.intent} label={`${inactive} Inactive`} />}
              </>
            }
            padding="none"
          >
            <ul className="space-y-2 bg-subtle p-3">
              {others.map((v) => (
                <li key={v.id} className="flex items-center gap-4 rounded-md border border-border-subtle bg-surface px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-body-sm-medium text-text-primary">{versionName(v)}</span>
                      <StatusChip intent={STATUS[v.status].intent} label={STATUS[v.status].label} />
                    </div>
                  </div>
                  <dl className="hidden shrink-0 items-center gap-6 text-caption md:flex">
                    <div className="flex gap-1">
                      <dt className="text-text-secondary">Created On</dt>
                      <dd className="text-text-primary">{formatDateTime(v.createdAt)}</dd>
                    </div>
                    <div className="flex gap-1">
                      <dt className="text-text-secondary">Last Updated</dt>
                      <dd className="text-text-primary">{formatDateTime(v.updatedAt)}</dd>
                    </div>
                  </dl>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button variant="tertiary" size="sm" startIcon={<VisibilityOutlined />} onClick={() => setViewing(v)}>
                      Preview
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => setActivating(v)}>
                      Activate
                    </Button>
                    <Menu
                      ariaLabel={`More actions for ${versionName(v)}`}
                      items={[
                        ...(v.status === 'draft'
                          ? [
                              {
                                label: 'Edit',
                                icon: <EditOutlined sx={{ fontSize: 18 }} />,
                                onClick: onEdit,
                                divider: true,
                              },
                            ]
                          : []),
                        {
                          label: 'Delete',
                          icon: <DeleteOutline sx={{ fontSize: 18 }} />,
                          danger: true,
                          onClick: () => setDeleting(v),
                        },
                      ]}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </Accordion>
        </div>
      )}

      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={
          viewing ? (
            <span className="flex items-center gap-2">
              {versionName(viewing)}
              <StatusChip intent={STATUS[viewing.status].intent} label={STATUS[viewing.status].label} />
            </span>
          ) : (
            ''
          )
        }
        subtitle={
          viewing && (
            <>
              Last Updated <span className="text-text-primary">{formatDateTime(viewing.updatedAt)}</span>
            </>
          )
        }
        icon={<AccountTreeOutlined sx={{ fontSize: 22 }} />}
        width={1040}
        height="85vh"
        disablePadding
        footer={
          viewing && (
            <>
              {viewing.status !== 'active' && (
                <Button
                  variant="tertiary"
                  startIcon={<DeleteOutline />}
                  sx={{ mr: 'auto', color: 'var(--ds-color-status-danger-fg)' }}
                  onClick={() => setDeleting(viewing)}
                >
                  Delete
                </Button>
              )}
              <Button variant="secondary" onClick={() => setViewing(null)}>
                Close
              </Button>
              {viewing === top && topLive ? (
                <Button startIcon={<EditOutlined />} onClick={onEdit}>
                  Edit
                </Button>
              ) : (
                <>
                  <Button variant="secondary" startIcon={<EditOutlined />} onClick={onEdit}>
                    Edit
                  </Button>
                  <Button onClick={() => setActivating(viewing)}>Activate {versionName(viewing)}</Button>
                </>
              )}
            </>
          )
        }
      >
        {viewing && (
          <div className="h-full">
            <WorkflowFlowPreview workflow={asWorkflow(workflow, viewing)} />
          </div>
        )}
      </Modal>

      <Dialog
        open={Boolean(activating)}
        onClose={() => setActivating(null)}
        title={`Activate ${activating ? versionName(activating) : 'this version'}?`}
        confirmLabel="Activate"
        cancelLabel="Cancel"
        onConfirm={confirmActivate}
      >
        New lifecycle events will run <strong className="text-text-primary">{activating ? versionName(activating) : ''}</strong>
        {topLive && top ? (
          <>
            {' '}
            instead of <strong className="text-text-primary">{versionName(top)}</strong>, which becomes inactive. Runs already in progress finish on{' '}
            {versionName(top)}.
          </>
        ) : (
          '.'
        )}
      </Dialog>

      <Dialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title={`Delete ${deleting ? versionName(deleting) : 'this version'}?`}
        tone="danger"
        confirmLabel="Delete"
        cancelLabel="Keep"
        onConfirm={confirmDelete}
      >
        <strong className="text-text-primary">{deleting ? versionName(deleting) : ''}</strong> will be removed from this workflow&apos;s history. The
        active version is not affected. This cannot be undone.
      </Dialog>
    </div>
  );
}
