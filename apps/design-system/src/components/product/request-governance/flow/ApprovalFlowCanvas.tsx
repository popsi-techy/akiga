'use client';

import * as React from 'react';
import MailOutlineOutlined from '@mui/icons-material/MailOutlineOutlined';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import HourglassEmptyOutlined from '@mui/icons-material/HourglassEmptyOutlined';
import PostAddOutlined from '@mui/icons-material/PostAddOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import MailOutlined from '@mui/icons-material/MailOutlined';
import PlaylistAddCheckOutlined from '@mui/icons-material/PlaylistAddCheckOutlined';
import ReplayOutlined from '@mui/icons-material/ReplayOutlined';
import CancelOutlined from '@mui/icons-material/CancelOutlined';
import NotificationsOutlined from '@mui/icons-material/NotificationsOutlined';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import PolicyOutlined from '@mui/icons-material/PolicyOutlined';
import ExpandMoreOutlined from '@mui/icons-material/ExpandMoreOutlined';
import ExpandLessOutlined from '@mui/icons-material/ExpandLessOutlined';
import AttachFileOutlined from '@mui/icons-material/AttachFileOutlined';
import { Avatar, AvatarGroup, Button, Card, InfoBanner, InfoRow, InfoRowGroup, Modal, StatusChip, TextAction, type AvatarDecision, FileAttachmentField, Tooltip, useToast } from '@ds/components';
import { TimelineFold, TimelineItem, type TimelineTone } from '@ds/components';
import { formatDate, formatDateTime } from '@/lib/datetime';
import { getApprovalPolicy } from '@/data/approval-policies';
import {
  STAGE_LABEL,
  approvalFlowComplete,
  approvalLevels,
  cancelRequest,
  escalateItemLevel,
  forceApproveItem,
  nudgeApprover,
  reassignItemApprover,
  hopApprovers,
  visibleApprovalLevels,
  type ApprovalHop,
  type GovernanceIdentity,
  type GovernanceRequest,
  type GovernanceRequestItem,
  type ItemFlowProgress,
  levelSettled,
} from '@/data/request-governance';
import { RoleProvisioning, roleProvisioningStatus } from './RoleProvisioning';
import { LevelApproversCard, LevelSlaCard } from './LevelDetails';
import { CompleteTaskModal } from '@/components/product/provisioning/ProvisioningTasksPage';
import { completeTask, getRequestProvisioningTasks, retryRoleTasks, retryTask, type ProvisioningTask } from '@/data/provisioning-tasks';
import { EmailVersionPreview, emailPreviewModalHeader } from '@/components/product/email-templates';
import { getEmailTemplate } from '@/data/email-templates';
import { CancelRequestDialog, EscalateDialog, ForceApproveDialog, NudgeDialog, ReassignDialog } from '../AdminActionDialogs';
import { PersonTip } from '../PersonTip';
import { LevelStateChip, levelToneOf, type FlowTone } from './flowVocabulary';

/**
 * The approval chain for one cart line, as a timeline.
 *
 * The same rail the SoD review and the request lifecycle use — a dashed column of dated
 * events, each with a node in its own state. An approval chain *is* that object, so it
 * gets the rail rather than a third hand-drawn column of connectors. The cards keep their
 * white surface; the rail supplies the marker and the line.
 *
 * Approval levels only. The request's other lifecycle phases — the policy and SoD check,
 * provisioning — are not decisions anybody makes, and putting them on the same ladder as
 * "Meera Iyer approved this" made three quarters of the diagram machine steps a reader
 * scrolls past to reach the one part with a person in it.
 *
 * Only as far as the chain has actually got. A level nobody has reached is not drawn: an
 * approval chain branches on what the level before it decided, so the rest of the ladder
 * is a route nobody has taken. The whole chain appears exactly when it becomes a fact.
 *
 * Time lives where it is true. An approver's decision time is on their own card; a
 * level's opened-and-closed times are its footer. A single timestamp at the top of a
 * level read well until a level had three approvers deciding on three different days,
 * and then it was a summary no one instant could honestly give.
 */
const TONE_TO_TIMELINE: Record<FlowTone, TimelineTone> = {
  done: 'success',
  current: 'warning',
  risk: 'warning',
  breached: 'danger',
  pending: 'neutral',
  failed: 'danger',
  skipped: 'neutral',
};

function toneIcon(tone: FlowTone): React.ReactNode {
  if (tone === 'done') return <CheckCircleOutlined sx={{ fontSize: 18 }} />;
  if (tone === 'failed') return <CloseOutlined sx={{ fontSize: 18 }} />;
  return <HourglassEmptyOutlined sx={{ fontSize: 18 }} />;
}

/**
 * One collapsible card for every entry on the chain.
 *
 * The header answers the three questions an admin scans for, each in a fixed place so the
 * column reads as one list: **which step** (eyebrow and title), **who and when** (the line
 * under it — avatars carry the outcome as a badge, the way a pull request shows its
 * reviewers, so no verb is needed), and **where it stands** (the chip, opposite). The
 * details open underneath: the step's facts as a label-over-value strip, then what people
 * wrote and attached.
 */
function FlowCard({
  eyebrow,
  title,
  meta,
  aside,
  open,
  onToggle,
  emphasis,
  menu,
  children,
}: {
  /** Actions on the step, in a ⋮ menu beside the header (outside its toggle button). */
  menu?: React.ReactNode;
  eyebrow?: string;
  title: React.ReactNode;
  /** Who and when. */
  meta?: React.ReactNode;
  aside?: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  /** Edge colour: the level deciding now, or a failed step. */
  emphasis?: 'live' | 'failed';
  children?: React.ReactNode;
}) {
  const border =
    emphasis === 'live'
      ? 'var(--ds-color-status-warning-fill)'
      : emphasis === 'failed'
        ? 'var(--ds-color-status-danger-fill)'
        : undefined;
  return (
    <div
      className={['w-full overflow-hidden rounded-lg border bg-surface', border ? '' : 'border-border'].join(' ')}
      style={border ? { borderColor: border } : undefined}
    >
      <div className="flex items-center">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex min-w-0 flex-1 items-center gap-4 px-4 py-3.5 text-left transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle"
      >
        <span className="min-w-0 flex-1">
          {eyebrow && <span className="mb-0.5 block text-caption text-text-tertiary">{eyebrow}</span>}
          <span className="block truncate text-body-strong text-text-primary">{title}</span>
          {meta && (
            <span className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-body-sm text-text-secondary">
              {meta}
            </span>
          )}
        </span>
        <span className="flex shrink-0 items-center gap-3">
          {aside}
          <ExpandMoreOutlined
            aria-hidden
            sx={{
              fontSize: 20,
              color: 'var(--ds-color-icon-default)',
              transform: open ? 'rotate(180deg)' : undefined,
              transition: 'transform 150ms',
            }}
          />
        </span>
      </button>
      {menu && <div className="shrink-0 pr-2">{menu}</div>}
      </div>
      {open && <div className="flex flex-col gap-4 border-t border-border-subtle p-4">{children}</div>}
    </div>
  );
}

const Dot = () => (
  <span aria-hidden className="text-text-tertiary">
    ·
  </span>
);

/** A time on the meta line — the quietest thing in the header. */
const When = ({ children }: { children: React.ReactNode }) => (
  <span className="inline-flex items-center gap-1 whitespace-nowrap text-caption tabular-nums text-text-tertiary">
    <ScheduleOutlined aria-hidden sx={{ fontSize: 14 }} />
    {children}
  </span>
);

/** The step's facts, label over value, in one row that wraps. */
function Facts({ items }: { items: Array<{ label: string; value: React.ReactNode } | false | "" | undefined | null> }) {
  const rows = items.filter(Boolean) as Array<{ label: string; value: React.ReactNode }>;
  // The details pattern (DS InfoRow): label left, value right, a rule under each row, split
  // into two balanced columns — equal rows, the left one takes the extra when odd.
  const half = Math.ceil(rows.length / 2);
  const columns = rows.length > 1 ? [rows.slice(0, half), rows.slice(half)] : [rows];
  return (
    <div className={`grid gap-x-8 rounded-lg border border-border bg-surface px-4 ${columns.length > 1 ? 'grid-cols-2' : ''}`}>
      {columns.map((col, c) => (
        <InfoRowGroup key={c} icons={false} className="self-start">
          {col.map((r) => (
            <InfoRow key={r.label} label={r.label} value={r.value} />
          ))}
        </InfoRowGroup>
      ))}
    </div>
  );
}

/** A person as a details value: avatar, name, and the identity card one hover away. */
function PersonValue({ person }: { person: GovernanceIdentity }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <Avatar name={person.name} size="xs" kind="person" />
      <span className="truncate">{person.name}</span>
      <PersonTip person={person} />
    </span>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-2 text-caption-strong text-text-secondary">{children}</p>
  );
}

/** Text a person typed, in a grey box so it reads apart from what the product says. */
function Quote({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-md bg-subtle px-3 py-2.5">
      <p className="text-caption text-text-tertiary">{label}</p>
      <p className="mt-0.5 text-body-sm text-text-primary">{children}</p>
    </div>
  );
}

function LevelCard({
  hop,
  index,
  tone,
  openedAt,
  slaDueAt,
  slaClock,
  onNotify,
  onNotifyAll,
  canceledAt,
  open,
  onToggle,
}: {
  /** Remind every approver the level is still waiting on. */
  onNotifyAll?: () => void;
  /** When the request was canceled, if it was. */
  canceledAt?: string;
  hop: ApprovalHop;
  index: number;
  tone: FlowTone;
  /** When this level started asking — the moment the level above it closed. */
  openedAt?: string;
  /** When the running SLA ends. */
  slaDueAt: string;
  slaClock: string;
  onNotify: (approver: GovernanceIdentity) => void;
  open: boolean;
  onToggle: () => void;
}) {
  const decided = levelSettled(hop);
  const live = !decided && !canceledAt;
  const approvers = hopApprovers(hop);

  /** When the level settled: the last answer that satisfied its rule. */
  const closedAt =
    hop.decidedAt ??
    approvers
      .map((a) => a.decidedAt)
      .filter((t): t is string => Boolean(t))
      .sort()
      .pop();

  // The header is the level, its time and its state — nothing else. Who answered is on the
  // approver cards inside. It shows when the level started, in every state; when it ended is
  // the SLA card's to say.
  const meta = openedAt ? <When>Started {formatDateTime(openedAt)}</When> : undefined;

  return (
    <FlowCard
      eyebrow={`Level ${index + 1}`}
      title={hop.label}
      aside={
        <>
          {meta}
          {canceledAt && !decided ? <StatusChip intent="neutral" label="Canceled" /> : <LevelStateChip tone={tone} />}
        </>
      }
      menu={
        live && onNotifyAll ? (
          // Upfront, not behind a ⋮: it is the level's one action, styled as the approver cards' Notify.
          <Button
            variant="secondary"
            size="xs"
            startIcon={<NotificationsOutlined sx={{ fontSize: 16 }} />}
            onClick={onNotifyAll}
            aria-label={`Notify all pending approvers on ${hop.label}`}
          >
            Notify All
          </Button>
        ) : undefined
      }
      open={open}
      onToggle={onToggle}
      emphasis={live ? 'live' : undefined}
    >
      <div className="flex flex-col gap-3">
        <LevelSlaCard hop={hop} slaDueAt={slaDueAt} slaClock={slaClock} closedAt={decided ? closedAt : undefined} canceledAt={canceledAt} />
        <LevelApproversCard hop={hop} live={live} onNotify={onNotify} />
      </div>
    </FlowCard>
  );
}

/**
 * The head of the chain: who asked and when; their reasons and files open underneath.
 */
function SubmissionCard({ row, open, onToggle }: { row: GovernanceRequest; open: boolean; onToggle: () => void }) {
  const onBehalf = row.requester.id !== row.target.id;
  const files = row.attachments ?? [];
  const hasBody = Boolean(row.businessJustification) || files.length > 0;

  return (
    <FlowCard
      title="Request Submitted"
      meta={
        <>
          {/* The same wording as the page header: "Requested by … · Requested for …". */}
          <span>
            Requested by <span className="text-text-primary">{row.requester.name}</span>
          </span>
          <Dot />
          <span>
            Requested for <span className="text-text-primary">{onBehalf ? row.target.name : 'Self'}</span>
          </span>
          {files.length > 0 && (
            <>
              <Dot />
              <span className="inline-flex items-center gap-1 text-caption text-text-secondary">
                <AttachFileOutlined aria-hidden sx={{ fontSize: 14 }} />
                {files.length === 1 ? '1 File' : `${files.length} Files`}
              </span>
            </>
          )}
        </>
      }
      // Time and state on the right, the same place every level card keeps them.
      aside={
        <>
          <When>{formatDateTime(row.submittedAt)}</When>
          <StatusChip intent="info" label="Submitted" />
        </>
      }
      open={open}
      onToggle={onToggle}
    >
      <Facts
        items={[
          { label: 'Requested For', value: <PersonValue person={row.target} /> },
          { label: 'Requested By', value: <PersonValue person={row.requester} /> },
        ]}
      />
      {row.businessJustification && <Quote label="Business Justification">{row.businessJustification}</Quote>}
      {files.length > 0 && (
        <div>
          <p className="mb-1.5 text-caption text-text-tertiary">
            {files.length === 1 ? '1 file attached to this request' : `${files.length} files attached to this request`}
          </p>
          <FileAttachmentField readOnly itemVariant="outlined" files={files} label="" />
        </div>
      )}
      {!hasBody && <p className="text-caption text-text-secondary">No justification or files were added.</p>}
    </FlowCard>
  );
}

/**
 * Which approval policy the request matched, and why. The system did it, so the meta line
 * names the policy rather than a person.
 */
function PolicyCard({
  policyId,
  matchedAt,
  reason,
  open,
  onToggle,
}: {
  policyId: string;
  matchedAt?: string;
  reason?: string;
  open: boolean;
  onToggle: () => void;
}) {
  const policy = getApprovalPolicy(policyId);
  const name = policy ? policy.policyName : 'Deleted Approval Policy';
  return (
    <FlowCard
      // Same shape as the board header ("SAP S/4HANA Finance – Bank Master Data"): the kind in
      // the secondary color, the policy's own name leading.
      title={
        <>
          <span className="text-body text-text-secondary">Approval Policy</span>
          <span aria-hidden className="text-text-tertiary">
            {' – '}
          </span>
          {name}
        </>
      }
      aside={
        <>
          {matchedAt && <When>{formatDateTime(matchedAt)}</When>}
          <StatusChip intent="success" label="Applied" />
        </>
      }
      open={open}
      onToggle={onToggle}
    >
      {/* Two cards: the policy itself, then why this request landed in it. The link opens the
          policy in a new tab, so the timeline stays put. */}
      <div className="space-y-3">
      <div className="rounded-lg border border-border bg-surface">
        <div className="flex items-center gap-3 px-4 py-3">
          {/* A policy is an entity, so its avatar is the square one. */}
          <Avatar name={name} size="sm" kind="entity" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-body-sm-strong text-text-primary">{name}</p>
            {policy?.description && <p className="truncate text-caption text-text-secondary">{policy.description}</p>}
          </div>
          {policy && (
            <Tooltip title="Open Approval Policy">
              <a
                href={`/iga/automation/approval-policies/${policy.id}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open ${policy.policyName} in a new tab`}
                className="grid shrink-0 place-items-center rounded-md p-1.5 text-icon transition-colors hover:bg-surface-hover hover:text-text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
              >
                <OpenInNewOutlined sx={{ fontSize: 16 }} />
              </a>
            </Tooltip>
          )}
        </div>
      </div>
      {reason && (
        <div className="rounded-lg border border-border bg-surface px-4 py-3">
          <p className="text-caption text-text-tertiary">Why It Matched</p>
          <p className="mt-0.5 text-body-sm text-text-primary">{reason}</p>
        </div>
      )}
      </div>
    </FlowCard>
  );
}

/**
 * The levels between the policy and the open level, folded into one row. The reader came for
 * the head (what was asked, which policy) and the tail (where the chain stands now); the
 * levels between are history, so they stay out of sight until asked for.
 */
function EarlierLevels({ hops, open, onToggle, anchorRef }: { hops: ApprovalHop[]; open: boolean; onToggle: () => void; anchorRef?: React.Ref<HTMLLIElement> }) {
  // "Completed", not "approved": a level closes either way, and a rejection can add levels too.
  const settled = hops.filter((h) => levelSettled(h)).length;
  const outcome = settled === hops.length ? 'All completed' : `${settled} of ${hops.length} completed`;
  // Who answered, once each, in the order they answered.
  const deciders = new Map<string, AvatarDecision>();
  for (const h of hops)
    for (const a of hopApprovers(h))
      if ((a.decision === 'approved' || a.decision === 'rejected') && !deciders.has(a.approver.name)) deciders.set(a.approver.name, a.decision);
  const from = hops[0].decidedAt;
  const to = hops[hops.length - 1].decidedAt;
  const span = from && to ? (formatDate(from) === formatDate(to) ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`) : null;

  return (
    <TimelineFold
      ground="subtle"
      anchorRef={anchorRef}
      open={open}
      onToggle={onToggle}
      label={`Approval Levels 1–${hops.length}`}
      summary={[outcome, span].filter(Boolean).join(' · ')}
      aside={deciders.size > 0 ? <AvatarGroup names={[...deciders.keys()]} decisions={[...deciders.values()]} max={3} size="sm" kind="person" /> : undefined}
    />
  );
}

/** The email every approval level sends when it opens. */
const APPROVAL_EMAIL_TEMPLATE_ID = 'review-request-new';

/**
 * The email that opened a level. Collapsed, it says only that the approvers were told and
 * when; opened, which email went out (with a preview and a link to the template) and who it
 * reached. Recipients live here, not on the approver cards below: an approver card is about
 * the decision, and the delivery belongs to the message.
 */
function NotificationCard({
  hop,
  at,
  open,
  onToggle,
  onPreview,
}: {
  hop: ApprovalHop;
  at?: string;
  open: boolean;
  onToggle: () => void;
  onPreview: () => void;
}) {
  const people = hopApprovers(hop).map((a) => a.approver);
  const failed = hop.notification?.status === 'failed';
  const template = getEmailTemplate(APPROVAL_EMAIL_TEMPLATE_ID);
  return (
    <FlowCard
      title={failed ? 'Notification Failed for Approvers' : 'Notification Sent to Approvers'}
      aside={
        <>
          {at && <When>{formatDateTime(at)}</When>}
          <StatusChip intent={failed ? 'danger' : 'success'} label={failed ? 'Failed' : 'Sent'} />
        </>
      }
      open={open}
      onToggle={onToggle}
      emphasis={failed ? 'failed' : undefined}
    >
      {template && (
        <div>
          <SectionLabel>Email Template</SectionLabel>
          <div className="flex items-center gap-3 rounded-lg border border-border bg-surface px-4 py-3">
            <Avatar name={template.name} size="sm" kind="entity" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-body-sm-strong text-text-primary">{template.name}</p>
              <p className="truncate text-caption text-text-secondary">{template.subjectLine}</p>
            </div>
            <Button variant="secondary" size="xs" onClick={onPreview}>
              Preview
            </Button>
            <Tooltip title="Open Email Template">
              <a
                href={`/iga/configurations/email/${template.id}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open the ${template.name} email template in a new tab`}
                className="grid shrink-0 place-items-center rounded-md p-1.5 text-icon transition-colors hover:bg-surface-hover hover:text-text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
              >
                <OpenInNewOutlined sx={{ fontSize: 16 }} />
              </a>
            </Tooltip>
          </div>
        </div>
      )}
      <div>
        <SectionLabel>Recipients ({people.length})</SectionLabel>
        <div className="divide-y divide-border rounded-lg border border-border bg-surface">
          {people.map((p) => (
            <div key={p.id} className="flex items-center gap-3 px-4 py-2.5">
              <Avatar name={p.name} size="sm" kind="person" />
              <div className="min-w-0 flex-1">
                <p className="flex min-w-0 items-center gap-1">
                  <span className="truncate text-body-sm-strong text-text-primary">{p.name}</span>
                  <PersonTip person={p} />
                </p>
                <p className="truncate text-caption text-text-secondary">{p.email}</p>
              </div>
              <StatusChip intent={failed ? 'danger' : 'success'} label={failed ? 'Not Delivered' : 'Delivered'} />
            </div>
          ))}
        </div>
      </div>
    </FlowCard>
  );
}

type ProvisioningState = 'done' | 'failed' | 'running';

/**
 * The last step: the provisioning task the approved line created, as the Provisioning Tasks
 * page knows it. One card names the task (its operation, then reference, mode, attempts) and links to
 * it in a new tab; under it, why it failed or how it was completed. A failed task offers the
 * same two ways out as that page: retry, or mark it completed by hand with a screenshot.
 */
function ProvisioningCard({
  task,
  state,
  open,
  onToggle,
  onRetry,
  onComplete,
}: {
  task?: ProvisioningTask;
  state: ProvisioningState;
  open: boolean;
  onToggle: () => void;
  onRetry: () => void;
  onComplete: () => void;
}) {
  const status = state === 'done' ? 'Provisioned' : state === 'failed' ? 'Failed' : 'In Progress';
  return (
    <FlowCard
      title="Provisioning Task"
      aside={
        <>
          {task && <When>{formatDateTime(task.updatedAt)}</When>}
          <StatusChip intent={state === 'done' ? 'success' : state === 'failed' ? 'danger' : 'info'} label={status} />
        </>
      }
      open={open}
      onToggle={onToggle}
      emphasis={state === 'failed' ? 'failed' : undefined}
    >
      {task ? (
        <>
          {/* Where the task stands, in a card above the task: the status, and when it failed
              (or was completed by hand) a banner saying why, and the ways out under it. */}
          <Card padding="sm">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-body-sm text-text-secondary">Status</span>
                <StatusChip intent={state === 'done' ? 'success' : state === 'failed' ? 'danger' : 'info'} label={status} />
              </div>
              {state === 'failed' && task.reason && (
                <InfoBanner tone="danger" layout="stacked" title="Failure Reason" description={task.reason} />
              )}
              {task.completion && (
                <InfoBanner
                  tone="success"
                  layout="stacked"
                  title="Completed by Hand"
                  description={`Marked as completed ${formatDateTime(task.completion.at)}, with ${task.completion.evidence} as evidence.${
                    task.completion.note ? ` Note: ${task.completion.note}` : ''
                  }`}
                />
              )}
              {state === 'running' && (
                <InfoBanner tone="info" description={`The connector is applying the change in ${task.applicationName}.`} />
              )}
              {state === 'failed' && (
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" size="sm" startIcon={<ReplayOutlined sx={{ fontSize: 18 }} />} onClick={onRetry}>
                    Retry
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    startIcon={<CheckCircleOutline sx={{ fontSize: 18 }} />}
                    onClick={onComplete}
                  >
                    Mark as Completed
                  </Button>
                </div>
              )}
            </div>
          </Card>
          <div className="rounded-lg border border-border bg-surface">
            <div className="flex items-center gap-3 px-4 py-3">
              <Avatar name={task.operation} size="sm" kind="entity" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-body-sm-strong text-text-primary">{task.operation}</p>
                <p className="truncate text-caption text-text-secondary">
                  {task.reference} · {task.mode} · {task.attempts} attempt{task.attempts === 1 ? '' : 's'}
                </p>
              </div>
              <Tooltip title="Open Provisioning Task">
                <a
                  href={`/iga/provisioning-tasks?task=${encodeURIComponent(task.id)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open provisioning task ${task.reference} in a new tab`}
                  className="grid shrink-0 place-items-center rounded-md p-1.5 text-icon transition-colors hover:bg-surface-hover hover:text-text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                >
                  <OpenInNewOutlined sx={{ fontSize: 16 }} />
                </a>
              </Tooltip>
            </div>
          </div>
        </>
      ) : (
        <Note>The task is created when the approved access reaches provisioning.</Note>
      )}
    </FlowCard>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed border-border px-4 py-3 text-body-sm text-text-secondary">
      {children}
    </p>
  );
}

export function ApprovalFlowCanvas({
  progress,
  item,
  onChanged,
}: {
  progress: ItemFlowProgress;
  /** The cart line on the board, for its provisioning task. */
  item?: GovernanceRequestItem;
  /** Called after the canvas changes the request (a retried or completed task). */
  onChanged?: () => void;
}) {
  const { view, slaStatus, slaClock } = progress;
  const levels = visibleApprovalLevels(view);
  const complete = approvalFlowComplete(view);
  const configured = approvalLevels(view).length > 0;
  const approvalStartedAt = view.stages.find((st) => st.id === 'approval')?.startedAt;
  const policyStage = view.stages.find((st) => st.id === 'policy');
  const policyId = policyStage?.state === 'done' ? policyStage.policyId : undefined;

  // The trailing note is an entry on the rail too, so the dash reaches it rather than
  // stopping at the last card and leaving the explanation floating. It only earns a node
  // when it has something to say: an empty/not-started line, or a chain that ended on a
  // rejection. A line that is simply still pending shows no tail — "more may come depending
  // on the decision" is the default state of any open chain and does not need stating.
  const tailMessage =
    levels.length === 0
      ? configured
        ? `Approvals have not started. This line is still at ${STAGE_LABEL[view.currentStage]}.`
        : 'No approval levels have run on this line.'
      : levels[levels.length - 1].decision === 'rejected'
        ? 'The chain ended here. Nothing after a rejection was asked of anyone.'
        : null;
  const showTail = !view.canceled && (levels.length === 0 || !complete) && tailMessage !== null;
  // Provisioning closes the chain once every level approved: did the access actually land?
  const provStage = view.stages.find((st) => st.id === 'provisioning');
  const approvedThrough = levels.length > 0 && levels.every((h) => h.decision === 'approved');
  const provState: ProvisioningState | null = !approvedThrough
    ? null
    : provStage?.state === 'failed' || view.failure
      ? 'failed'
      : provStage?.state === 'done'
        ? 'done'
        : provStage?.state === 'current'
          ? 'running'
          : null;
  const showProv = provState !== null;
  // Two or more levels before the last fold into one row. The last level always shows.
  const earlier = levels.length >= 3 ? levels.slice(0, -1) : [];
  const [showEarlier, setShowEarlier] = React.useState(false);
  const lineKey = levels.map((h) => h.id).join('|');
  React.useEffect(() => setShowEarlier(false), [lineKey]);
  const toast = useToast();
  const [notifyFor, setNotifyFor] = React.useState<GovernanceIdentity | null>(null);
  const [notifyAll, setNotifyAll] = React.useState<GovernanceIdentity[] | null>(null);
  /** The approvers a level is still waiting on. */
  const pendingOn = (hop: ApprovalHop) => hopApprovers(hop).filter((d) => d.state === 'current').map((d) => d.approver);
  const [previewOpen, setPreviewOpen] = React.useState(false);
  /** The provisioning task being marked completed by hand. */
  const [completing, setCompleting] = React.useState<ProvisioningTask | null>(null);
  // The administrator action being confirmed, and the level it was asked on.
  const [adminAction, setAdminAction] = React.useState<{ kind: 'reassign' | 'force' | 'escalate' | 'cancel'; hop: ApprovalHop } | null>(null);
  const done = (message: string) => {
    setAdminAction(null);
    onChanged?.();
    toast.success(message);
  };
  // The tasks this line's provisioning created, from the Provisioning Tasks store: a role has one per entitlement.
  const provTasks = item && provState ? getRequestProvisioningTasks(item.id) : [];
  const provTask = provTasks[0];
  const roleStatus = provTask?.technicalRoleName ? roleProvisioningStatus(provTasks) : null;
  const previewTemplate = getEmailTemplate(APPROVAL_EMAIL_TEMPLATE_ID);
  // The last level (where the chain stands now) opens by default; the rest stay folded.
  // A failed grant opens too: it is the one thing on the line that needs someone.
  const lastId = provState === 'failed' ? 'provisioning' : levels[levels.length - 1]?.id;
  const [openCards, setOpenCards] = React.useState<Set<string>>(() => new Set(lastId ? [lastId] : []));
  // Reset for another line or a new level only: a retry must not fold the card it was pressed in.
  React.useEffect(() => setOpenCards(new Set(lastId ? [lastId] : [])), [lineKey]);
  const isOpen = (id: string) => openCards.has(id);
  const toggle = (id: string) =>
    setOpenCards((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const earlierRef = React.useRef<HTMLLIElement>(null);
  // Hiding from the foot of the group keeps the reader in place: the folded row slides back
  // under them instead of leaving them below a gap where six cards were.
  const hideEarlier = () => {
    setShowEarlier(false);
    requestAnimationFrame(() => earlierRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  };

  return (
    <>
    <ol className="flex flex-col">
      {/* A record being filed, not a message being sent. The paper plane is the send
          control of every mail and chat client there is, and nothing here was sent
          anywhere — a request was written down and entered the chain. The document with a
          plus says that, and it stays clearly distinct from the tick, cross and hourglass
          the decision nodes below it wear. */}
      <TimelineItem
        icon={<PostAddOutlined sx={{ fontSize: 18 }} />}
        tone="info"
        ground="subtle"
        first
        last={!policyId && levels.length === 0 && !showTail}
      >
        <SubmissionCard row={view} open={isOpen('submission')} onToggle={() => toggle('submission')} />
      </TimelineItem>

      {/* The policy the request matched: a machine step, so a neutral node, but the one that
          explains every level after it. */}
      {policyId && (
        <TimelineItem
          icon={<PolicyOutlined sx={{ fontSize: 18 }} />}
          tone="neutral"
          ground="subtle"
          last={levels.length === 0 && !showTail}
        >
          <PolicyCard
            policyId={policyId}
            matchedAt={policyStage?.completedAt}
            reason={policyStage?.note}
            open={isOpen('policy')}
            onToggle={() => toggle('policy')}
          />
        </TimelineItem>
      )}

      {earlier.length > 0 && (
        <EarlierLevels anchorRef={earlierRef} hops={earlier} open={showEarlier} onToggle={() => (showEarlier ? hideEarlier() : setShowEarlier(true))} />
      )}

      {levels.map((hop, i) => {
        if (i < earlier.length && !showEarlier) return null;
        const tone = levelToneOf(hop, slaStatus);
        const openedAt = i === 0 ? approvalStartedAt : levels[i - 1].decidedAt ?? approvalStartedAt;
        const mailFailed = hop.notification?.status === 'failed';
        return (
          <React.Fragment key={hop.id}>
          {/* The email that asked this level, just before it. */}
          <TimelineItem
            icon={<MailOutlined sx={{ fontSize: 18 }} />}
            tone={mailFailed ? 'danger' : 'neutral'}
            ground="subtle"
          >
            <NotificationCard
              hop={hop}
              at={hop.notification?.at ?? openedAt}
              open={isOpen(`mail-${hop.id}`)}
              onToggle={() => toggle(`mail-${hop.id}`)}
              onPreview={() => setPreviewOpen(true)}
            />
          </TimelineItem>
          <TimelineItem
            icon={toneIcon(tone)}
            tone={TONE_TO_TIMELINE[tone]}
            ground="subtle"
            last={i === levels.length - 1 && !showTail && !showProv}
          >
            <LevelCard
              hop={hop}
              index={i}
              tone={tone}
              openedAt={openedAt}
              slaDueAt={view.slaDueAt}
              slaClock={slaClock}
              onNotify={setNotifyFor}
              canceledAt={view.canceled?.at}
              onNotifyAll={item && !view.canceled && pendingOn(hop).length > 0 ? () => setNotifyAll(pendingOn(hop)) : undefined}
              open={isOpen(hop.id)}
              onToggle={() => toggle(hop.id)}
            />
            {/* A second way to fold the group, at its foot, so hiding six cards does not
                mean scrolling back up past them. */}
            {showEarlier && i === earlier.length - 1 && (
              <div className="mt-3 flex justify-center">
                <TextAction icon={<ExpandLessOutlined />} onClick={hideEarlier}>
                  Hide {earlier.length} Levels
                </TextAction>
              </div>
            )}
          </TimelineItem>
          </React.Fragment>
        );
      })}

      {view.canceled && (
        <TimelineItem icon={<CancelOutlined sx={{ fontSize: 18 }} />} tone="neutral" ground="subtle" last={!showProv}>
          <FlowCard
            title="Request Canceled"
            aside={
              <>
                <When>{formatDateTime(view.canceled.at)}</When>
                <StatusChip intent="neutral" label="Canceled" />
              </>
            }
            open={isOpen('canceled')}
            onToggle={() => toggle('canceled')}
          >
            <Quote label="Reason">{view.canceled.reason}</Quote>
          </FlowCard>
        </TimelineItem>
      )}

      {showProv && provState && (
        <TimelineItem
          icon={<PlaylistAddCheckOutlined sx={{ fontSize: 18 }} />}
          tone={roleStatus?.intent ?? (provState === 'done' ? 'success' : provState === 'failed' ? 'danger' : 'info')}
          ground="subtle"
          last={!showTail}
        >
          {roleStatus ? (
            <FlowCard
              title="Provisioning Tasks"
              aside={
                <>
                  <When>{formatDateTime(provTasks.map((t) => t.updatedAt).sort().at(-1)!)}</When>
                  <StatusChip intent={roleStatus.intent} label={roleStatus.label} />
                </>
              }
              open={isOpen('provisioning')}
              onToggle={() => toggle('provisioning')}
              emphasis={provState === 'failed' ? 'failed' : undefined}
            >
              <RoleProvisioning
                tasks={provTasks}
                onRetry={(tasks) => {
                  retryRoleTasks(tasks);
                  onChanged?.();
                  toast.success(tasks.length === 1 ? 'Provisioning task retried.' : `${tasks.length} provisioning tasks retried.`);
                }}
                onComplete={setCompleting}
              />
            </FlowCard>
          ) : (
          <ProvisioningCard
            task={provTask}
            state={provState}
            open={isOpen('provisioning')}
            onToggle={() => toggle('provisioning')}
            onRetry={() => {
              if (!provTask) return;
              retryTask(provTask);
              onChanged?.();
              toast.success('Provisioning task retried.');
            }}
            onComplete={() => provTask && setCompleting(provTask)}
          />
          )}
        </TimelineItem>
      )}

      {/* Why the ladder stops here, said in the open. An absence with no explanation reads
          as a page that failed to load the rest of itself. */}
      {showTail && tailMessage && (
        <TimelineItem icon={<HourglassEmptyOutlined sx={{ fontSize: 18 }} />} tone="neutral" ground="subtle" last>
          <Note>{tailMessage}</Note>
        </TimelineItem>
      )}
    </ol>
    <Modal
      open={previewOpen && Boolean(previewTemplate)}
      onClose={() => setPreviewOpen(false)}
      {...(previewTemplate
        ? emailPreviewModalHeader({ versionName: 'Default', emailName: previewTemplate.name, inUse: true, scope: 'system' })
        : { title: 'Email', icon: <MailOutlineOutlined /> })}
      width={640}
    >
      {previewTemplate && (
        <EmailVersionPreview
          template={previewTemplate}
          subject={previewTemplate.subjectLine}
          ariaLabel={`${previewTemplate.name} preview`}
        />
      )}
    </Modal>
    {completing && (
      <CompleteTaskModal
        task={completing}
        onClose={() => setCompleting(null)}
        onConfirm={(evidence, note) => {
          completeTask(completing, evidence, note);
          setCompleting(null);
          onChanged?.();
          toast.success('Provisioning task marked as completed.');
        }}
      />
    )}
    {item && adminAction && (
      <>
        <ReassignDialog
          row={view}
          approvers={hopApprovers(adminAction.hop)
            .filter((d) => d.decision !== 'approved' && d.decision !== 'rejected')
            .map((d) => d.approver)}
          exclude={hopApprovers(adminAction.hop).map((d) => d.approver.id)}
          open={adminAction.kind === 'reassign'}
          onClose={() => setAdminAction(null)}
          onConfirm={(reviewerId, reason, fromId) => {
            reassignItemApprover(view.id, item.id, adminAction.hop.id, fromId, reviewerId, reason);
            done('Approver reassigned.');
          }}
        />
        <ForceApproveDialog
          row={view}
          itemName={item.resourceName}
          open={adminAction.kind === 'force'}
          onClose={() => setAdminAction(null)}
          onConfirm={(reason) => {
            forceApproveItem(view.id, item.id, reason);
            done(`${item.resourceName} force-approved and sent to provisioning.`);
          }}
        />
        <EscalateDialog
          row={view}
          levelName={adminAction.hop.label}
          open={adminAction.kind === 'escalate'}
          onClose={() => setAdminAction(null)}
          onConfirm={(note) => {
            escalateItemLevel(view.id, item.id, adminAction.hop.label, note);
            done(`${adminAction.hop.label} escalated to the approvers' managers.`);
          }}
        />
        <CancelRequestDialog
          row={view}
          open={adminAction.kind === 'cancel'}
          onClose={() => setAdminAction(null)}
          onConfirm={(reason) => {
            cancelRequest(view.id, reason);
            done('Request canceled.');
          }}
        />
      </>
    )}
    <NudgeDialog
      row={view}
      approver={notifyFor}
      open={Boolean(notifyFor)}
      onClose={() => setNotifyFor(null)}
      onConfirm={(channel) => {
        if (notifyFor) nudgeApprover(view.id, channel, notifyFor);
        toast.success(`Notification sent to ${notifyFor?.name ?? 'the approver'}.`);
        setNotifyFor(null);
      }}
    />
    <NudgeDialog
      row={view}
      approvers={notifyAll ?? undefined}
      open={Boolean(notifyAll)}
      onClose={() => setNotifyAll(null)}
      onConfirm={(channel) => {
        for (const a of notifyAll ?? []) nudgeApprover(view.id, channel, a);
        const n = notifyAll?.length ?? 0;
        toast.success(n === 1 ? `Notification sent to ${notifyAll![0].name}.` : `Notifications sent to ${n} approvers.`);
        setNotifyAll(null);
      }}
    />
    </>
  );
}
