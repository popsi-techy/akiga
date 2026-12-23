'use client';

import * as React from 'react';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import { Card, InfoBanner, InfoTip, ProgressRing } from '@ds/components';
import { APPROVER_TYPE_LABEL } from '@/data/automation-types';
import { formatDateTime } from '@/lib/datetime';
import {
  SLA_EXPIRY_LABEL,
  hopApprovers,
  requiredApprovalCount,
  type ApprovalDecision,
  type ApprovalHop,
  type GovernanceIdentity,
} from '@/data/request-governance';
import { ApproverCard } from './ApproverCard';

/**
 * What an open approval level shows: the time it has, then who decides it.
 *
 * Two cards, one question each: a white one for the time, a grey one holding a white card per person. Every state keeps the same four details in the same places,
 * so a reader moving down the chain compares levels without re-reading labels.
 */

const OVERRIDE = 'Administrator override: ';

/** The administrator's reason, when one approved the level in place of its approvers. */
const overrideReason = (hop: ApprovalHop): string | null => (hop.note?.startsWith(OVERRIDE) ? hop.note.slice(OVERRIDE.length) : null);

/**
 * Each person asked, with their own answer only. A level with one approver stores the level's
 * outcome on that person, so when the SLA rule or an administrator decided it, their name would
 * carry an approval they never gave.
 */
function ownAnswers(hop: ApprovalHop): ApprovalDecision[] {
  const decidedForThem = Boolean(hop.slaExpired) || overrideReason(hop) !== null;
  if (hop.approvers?.length || !decidedForThem) return hopApprovers(hop);
  return [{ approver: hop.approver, state: 'skipped', decision: 'pending' }];
}

const answered = (d: ApprovalDecision) => d.decision === 'approved' || d.decision === 'rejected';

/** "2 days", "12 hours", "1 day 12 hours": the full time a policy gives a level. */
function formatSlaTotal(hours: number): string {
  const d = Math.floor(hours / 24);
  const h = hours % 24;
  return [d && `${d} ${d === 1 ? 'day' : 'days'}`, h && `${h} ${h === 1 ? 'hour' : 'hours'}`].filter(Boolean).join(' ');
}

/** "Ana", "Ana and Ben", "Ana, Ben and Cy". */
const nameList = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

/** Who held the level up, and what the policy did about it, in one sentence. */
function expiredNote(hop: ApprovalHop): string {
  const silent = ownAnswers(hop).filter((d) => !answered(d)).map((d) => d.approver.name);
  const action = hop.slaExpired?.action;
  const then =
    action === 'autoApprove'
      ? 'the request was approved automatically'
      : action === 'autoReject'
        ? 'the request was rejected automatically'
        : `the request was sent to ${hop.breachPath?.label ?? 'the SLA Breached path'}`;
  return `${silent.length ? `${nameList(silent)} did not respond in time` : 'The level was not decided in time'}, so ${then}.`;
}

function Detail({ label, className, children }: { label: string; className: string; children: React.ReactNode }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <dt className="text-caption text-text-secondary">{label}</dt>
      <dd className="mt-0.5 whitespace-nowrap text-body-sm-medium tabular-nums text-text-primary">
        {children}
      </dd>
    </div>
  );
}

/**
 * The level's SLA: a ring that empties as the time runs out, beside the same facts in words.
 * The ring is never the only place a state is told.
 */
export function LevelSlaCard({
  hop,
  slaDueAt,
  slaClock,
  closedAt,
  canceledAt,
}: {
  hop: ApprovalHop;
  /** When the running SLA ends. Read only while the level is deciding. */
  slaDueAt: string;
  slaClock: string;
  closedAt?: string;
  /** Set when the request was canceled before this level decided. */
  canceledAt?: string;
}) {
  const expired = Boolean(hop.slaExpired);
  const state = expired ? 'expired' : closedAt ? 'ended' : canceledAt ? 'canceled' : 'live';
  const total = hop.slaHours ?? 0;
  const hoursLeft = Math.max(0, (new Date(slaDueAt).getTime() - Date.now()) / 36e5);

  const view = {
    live: { label: 'Time Left', value: slaClock.replace(/ left$/, ''), ring: 'warning', dateLabel: 'Ends On', date: slaDueAt },
    ended: { label: 'Result', value: 'On Time', ring: 'success', dateLabel: 'Ended On', date: closedAt },
    expired: { label: 'Result', value: 'Expired', ring: 'danger', dateLabel: 'Expired On', date: hop.slaExpired?.at },
    canceled: { label: 'Result', value: 'Canceled', ring: null, dateLabel: 'Canceled On', date: canceledAt },
  }[state];

  return (
    <Card padding="sm">
      <div className="flex items-center gap-4">
        <span className="grid shrink-0 text-icon">
          <ProgressRing
            value={state === 'live' ? hoursLeft : view.ring ? 1 : 0}
            total={state === 'live' ? Math.max(total, hoursLeft) : 1}
            size={36}
            thickness={4}
            accent={view.ring ? `var(--ds-color-status-${view.ring}-fill)` : undefined}
            completeCheck={false}
          />
        </span>
        <dl className="flex min-w-0 flex-1 flex-wrap gap-x-4 gap-y-3">
          <Detail label={view.label} className="w-[72px]">
            {view.value}
          </Detail>
          {total > 0 && (
            <Detail label="SLA" className="w-[60px]">
              {formatSlaTotal(total)}
            </Detail>
          )}
          {view.date && (
            <Detail label={view.dateLabel} className="flex-[1.3_1_160px]">
              {formatDateTime(view.date)}
            </Detail>
          )}
          <Detail label="After SLA Expiry" className="flex-[1_1_116px]">
            {SLA_EXPIRY_LABEL[hop.afterExpiry ?? 'autoReject']}
          </Detail>
        </dl>
      </div>
      {expired && <InfoBanner layout="stacked" tone="danger" description={expiredNote(hop)} className="mt-3" />}
    </Card>
  );
}

/** How far the approvals have got. One approver needs no count. */
function approvalsLine(hop: ApprovalHop, people: ApprovalDecision[], live: boolean): React.ReactNode {
  if (overrideReason(hop) !== null) return 'Approved by an administrator';
  if (people.some((d) => d.decision === 'rejected')) return 'Rejected';
  const got = people.filter((d) => d.decision === 'approved').length;
  if (people.length === 1) return got ? 'Approval received' : live ? 'Waiting for approval' : 'No approval received';
  const needed = requiredApprovalCount(hop);
  return (
    <>
      <span className="text-caption-strong text-text-primary">
        {Math.min(got, needed)} of {needed}
      </span>{' '}
      {needed === 1 ? 'approval' : 'approvals'} received
    </>
  );
}

/** What the count means, and the rule the approval policy set for this level. */
function approvalRuleNote(hop: ApprovalHop, total: number): string {
  const needed = requiredApprovalCount(hop);
  // The rule by the name the policy builder gives it, then what it asked for here.
  const rule = {
    all: `All Approvers Must Approve, so ${total === 2 ? 'both' : `all ${total}`} approvers have to approve.`,
    anyOne: `Any One Approver, so 1 approval from the ${total} approvers is enough.`,
    majority: `Majority, so ${needed} of the ${total} approvers have to approve.`,
    threshold: `At Least ${needed} Approvers, so ${needed} of the ${total} approvers have to approve.`,
  }[hop.completionRule ?? 'all'];
  return `Approvals received out of the number this level needs. The completion rule in the approval policy is ${rule}`;
}

/** Who decides the level: how the policy chose them, how many have approved, and each person. */
export function LevelApproversCard({
  hop,
  live,
  onNotify,
}: {
  hop: ApprovalHop;
  live: boolean;
  onNotify: (approver: GovernanceIdentity) => void;
}) {
  const people = ownAnswers(hop);
  const reason = overrideReason(hop);
  const Icon = people.length > 1 ? GroupsOutlined : PersonOutlined;
  const title = hop.approverType ? APPROVER_TYPE_LABEL[hop.approverType] : people.length > 1 ? 'Approvers' : 'Approver';
  return (
    <section aria-label={title} className="rounded-lg bg-subtle p-3">
      <div className="mb-3 flex items-center gap-2 px-1">
        <Icon aria-hidden sx={{ fontSize: 18 }} className="shrink-0 text-icon" />
        <h3 className="min-w-0 flex-1 truncate text-body-sm-strong text-text-primary">{title}</h3>
        <span className="flex shrink-0 items-center gap-1 text-caption text-text-secondary">
          <span>{approvalsLine(hop, people, live)}</span>
          {people.length > 1 && <InfoTip label="About the approval count" content={approvalRuleNote(hop, people.length)} />}
        </span>
      </div>
      <div className="flex flex-col gap-2">
        {reason && <InfoBanner layout="stacked" title="Administrator Override" description={reason} />}
        {people.map((decision) => (
          <ApproverCard
            key={decision.approver.id}
            decision={decision}
            label={hop.label}
            noResponse={Boolean(hop.slaExpired) && !answered(decision)}
            onNotify={live ? () => onNotify(decision.approver) : undefined}
          />
        ))}
      </div>
    </section>
  );
}
