'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import EditOutlined from '@mui/icons-material/EditOutlined';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import BlockOutlined from '@mui/icons-material/BlockOutlined';
import BoltOutlined from '@mui/icons-material/BoltOutlined';
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined';
import { Avatar, Button, Dialog, Drawer, Input, Menu, StatusChip, Tabs, useToast } from '@ds/components';
import { getWorkflow, deleteWorkflow, updateWorkflow } from '@/data/workflows';
import { allBlocks, isBlockComplete } from '@/lib/workflow-tree';
import type { AutomationWorkflow } from '@/data/automation-types';
import { WorkflowVersionsView } from '@/components/product/automation/WorkflowVersionsView';
import { ExecutionHistoryTab } from '@/components/product/automation/ExecutionHistoryTab';
import { workflowRunStats } from '@/data/workflow-runs';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';

const LIST_HREF = '/iga/automation/workflows';

const TABS = [
  { value: 'workflow', label: 'Workflow Versions' },
  { value: 'history', label: 'Execution History' },
];

/**
 * Workflow detail — the read-only counterpart to the builder, matching the
 * approval-policy detail shell.
 *
 * One deliberate difference from that page: the flow is shown as the **branching
 * canvas**, not a stage list. An approval policy answers a linear question (who
 * approves, in what order), so it flattens well. A workflow's branching is the
 * substance — a Multisplit fanning a joiner population into per-department lanes
 * cannot be described as a sequence without losing what it does.
 *
 */
export default function WorkflowDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const [workflow, setWorkflow] = React.useState<AutomationWorkflow | null>(null);
  const [loaded, setLoaded] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [deactivateOpen, setDeactivateOpen] = React.useState(false);
  const [tab, setTab] = React.useState('workflow');
  const [detailsOpen, setDetailsOpen] = React.useState(false);
  const [draftName, setDraftName] = React.useState('');
  const [draftDescription, setDraftDescription] = React.useState('');

  const stats = React.useMemo(() => workflowRunStats(params.id), [params.id]);

  React.useEffect(() => {
    setWorkflow(getWorkflow(params.id));
    setLoaded(true);
    // `?tab=history` opens straight on Execution History — how a failed run is linked to.
    if (new URLSearchParams(window.location.search).get('tab') === 'history') setTab('history');
  }, [params.id]);

  useSetBreadcrumbs(workflow ? [{ label: 'Workflows', href: LIST_HREF }, { label: workflow.name }] : null);

  const openBuilder = () => router.push(`${LIST_HREF}/${params.id}/builder`);
  const openDetails = () => {
    if (!workflow) return;
    setDraftName(workflow.name);
    setDraftDescription(workflow.description ?? '');
    setDetailsOpen(true);
  };
  const saveDetails = () => {
    if (!workflow || !draftName.trim()) return;
    const saved = updateWorkflow({ ...workflow, name: draftName.trim(), description: draftDescription.trim() });
    setWorkflow(saved);
    setDetailsOpen(false);
    toast.success('Workflow details saved.');
  };

  const incomplete = workflow
    ? allBlocks(workflow.root).filter((n) => !isBlockComplete(n)).length
    : 0;

  if (loaded && !workflow) {
    return (
      <div className="mx-auto max-w-2xl py-16 text-center">
        <h1 className="text-h3 text-text-primary">Workflow Not Found</h1>
        <p className="mt-2 text-body text-text-secondary">This workflow does not exist or was deleted.</p>
        <div className="mt-4 flex justify-center">
          <Link href={LIST_HREF}>
            <Button variant="secondary">Back to Workflows</Button>
          </Link>
        </div>
      </div>
    );
  }
  if (!workflow) return null;

  const activate = () => {
    if (!workflow.event) {
      toast.error('Choose a trigger event first.');
      return;
    }
    if (incomplete > 0) {
      toast.error(`${incomplete} step${incomplete === 1 ? '' : 's'} still incomplete`);
      return;
    }
    const saved = updateWorkflow({ ...workflow, status: 'active' });
    setWorkflow(saved);
    toast.success(`“${saved.name}” activated.`);
  };

  /**
   * Deactivating confirms; activating does not. Turning a workflow on is visible
   * on the next lifecycle event. Turning it off is silent — identities already
   * processed keep what it granted — so the confirm is the only signal.
   */
  const deactivate = () => {
    const saved = updateWorkflow({ ...workflow, status: 'draft' });
    setWorkflow(saved);
    setDeactivateOpen(false);
    toast.success(`“${saved.name}” deactivated. It is a draft again.`);
  };

  return (
    <div className="flex h-full flex-col">
      {/* Sticky top: identity + actions, matching the approval-policy detail shell */}
      {/* No bottom padding: the tab underline has to land ON the header's bottom
          border, the way the approval-policy header does. A `pb` here floats the
          tabs above the rule and reads as a gap. */}
      <div className="ds-bleed-x ds-gutter-x -mt-6 shrink-0 border-b border-border bg-canvas pt-3">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Avatar name={workflow.name} initials={workflow.name.charAt(0).toUpperCase()} size="md" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-h4 text-text-primary">{workflow.name}</h1>
                <StatusChip
                  intent={workflow.status === 'active' ? 'success' : 'neutral'}
                  label={workflow.status === 'active' ? 'Active' : 'Draft'}
                />
                <StatusChip intent="info" icon={<BoltOutlined />} label={workflow.event ? workflow.event.label : 'No Trigger'} />
                {incomplete > 0 && <StatusChip intent="warning" label={`${incomplete} incomplete`} />}
              </div>
              <p className="mt-px max-w-2xl text-body-sm text-text-secondary">
                {workflow.description || 'No description.'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {workflow.status === 'draft' ? (
              <Button
                variant="secondary"
                startIcon={<CheckCircleOutlined />}
                onClick={activate}
                disabled={incomplete > 0 || !workflow.event}
                title={
                  !workflow.event
                    ? 'Choose a trigger event first'
                    : incomplete > 0
                      ? `${incomplete} step${incomplete === 1 ? '' : 's'} must be configured first`
                      : undefined
                }
              >
                Activate
              </Button>
            ) : (
              <Button
                variant="secondary"
                startIcon={<BlockOutlined />}
                onClick={() => setDeactivateOpen(true)}
              >
                Deactivate
              </Button>
            )}
            <Button variant="secondary" startIcon={<EditOutlined />} onClick={openDetails}>
              Edit Basic Details
            </Button>
            <Menu
              items={[
                {
                  label: 'Duplicate',
                  icon: <ContentCopyOutlined sx={{ fontSize: 18 }} />,
                  onClick: () => toast.info('Duplicate coming soon.'),
                  divider: true,
                },
                {
                  label: 'Delete',
                  icon: <DeleteOutline sx={{ fontSize: 18 }} />,
                  danger: true,
                  onClick: () => setDeleteOpen(true),
                },
              ]}
            />
          </div>
        </div>
        <Tabs
          items={TABS.map((t) => (t.value === 'history' ? { ...t, count: stats.total } : t))}
          value={tab}
          onChange={setTab}
          noBorder
          aria-label="Workflow Details"
        />
      </div>

      {/* Tab content — fills the remaining height */}
      <div className="min-h-0 flex-1 pt-5">
        {tab === 'workflow' && <WorkflowVersionsView workflow={workflow} onWorkflowChange={setWorkflow} onEdit={openBuilder} />}
        {tab === 'history' && <ExecutionHistoryTab workflowId={workflow.id} />}
      </div>

      <Drawer
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        title="Edit Basic Details"
        subtitle="Update the name and description. To change the steps, edit a version."
        icon={<AccountTreeOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDetailsOpen(false)}>
              Cancel
            </Button>
            <Button disabled={!draftName.trim()} onClick={saveDetails}>
              Save
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <Input
            label="Workflow Name"
            required
            placeholder="Enter a workflow name e.g. Engineering Onboarding"
            size="sm"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && saveDetails()}
          />
          <Input
            label="Description"
            placeholder="Describe what it automates e.g. Provisions Slack and Jira for new engineers"
            size="sm"
            multiline
            minRows={3}
            value={draftDescription}
            onChange={(e) => setDraftDescription(e.target.value)}
          />
        </div>
      </Drawer>

      <Dialog
        open={deactivateOpen}
        onClose={() => setDeactivateOpen(false)}
        title="Deactivate this workflow?"
        confirmLabel="Deactivate"
        cancelLabel="Keep Active"
        onConfirm={deactivate}
      >
        New lifecycle events will stop running this workflow, and it returns to{' '}
        <strong className="text-text-primary">Draft</strong> so you can keep editing it. Identities
        already processed keep the access it granted — deactivating never revokes.
      </Dialog>

      <Dialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete this workflow?"
        tone="danger"
        confirmLabel="Delete"
        onConfirm={() => {
          deleteWorkflow(workflow.id);
          toast.success(`“${workflow.name}” deleted.`);
          router.push(LIST_HREF);
        }}
      >
        <strong className="text-text-primary">{workflow.name}</strong> will be permanently removed,
        along with everything it automates. Identities already processed keep the access it granted.
        This cannot be undone.
      </Dialog>
    </div>
  );
}
