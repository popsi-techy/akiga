'use client';

import * as React from 'react';
import { TimelineItem, type TimelineTone } from '@ds/components';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import PersonAddOutlined from '@mui/icons-material/PersonAddOutlined';
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import SyncOutlined from '@mui/icons-material/SyncOutlined';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import { Button, InfoBanner, StatusChip } from '@ds/components';
import { failedRevocationIds, getAccess } from '@/data/sod';
import type { AcceptedRisk, SodReview, SodRule } from '@/data/sod-types';
import { AccessDetailsTip } from './AccessDetails';
import { AccessLead, accessAppName, formatDateTime, formatUntil, revokedAccessPhrase } from './labels';
import { RuleStatusPill } from './resolution-ui';
import { buildAuditTimeline, type AuditTimelineItem } from './audit-timeline';

/**
 * The review's timeline — setup events plus one consolidated submission card.
 * Surfaced as the "Review Timeline" tab on the violation page.
 *
 * Purely presentational so any container can host it; the violation page renders
 * it as a tab. The `ring-surface` on each node assumes a light container.
 */
export function DecisionHistoryTimeline({
  review,
  entries: entriesProp,
  onRetryRevocation,
}: {
  review?: SodReview | null;
  /** @deprecated Pass `review` instead. */
  entries?: SodReview['audit'];
  /** Retry one refused revocation; offered on its latest failed event only. */
  onRetryRevocation?: (accessId: string) => void;
}) {
  const timeline = React.useMemo(() => {
    if (review) return buildAuditTimeline(review);
    const fallback = entriesProp ?? [];
    return fallback
      .filter((e) => e.action === 'Violation detected' || e.action === 'Reviewer assigned')
      .map((entry) => ({ kind: 'setup' as const, entry }));
  }, [review, entriesProp]);

  // Revocations the app refused: a combination they were meant to clear is not resolved yet.
  const failedIds = React.useMemo(() => new Set(review ? failedRevocationIds(review) : []), [review]);

  // Newest first, so the first revocation event per access is its latest attempt: only a
  // latest attempt that failed (still failing now) gets a Retry.
  const retryable = new Set<number>();
  const seen = new Set<string>();
  timeline.forEach((it, i) => {
    if (it.kind !== 'revocation' || seen.has(it.accessId)) return;
    seen.add(it.accessId);
    if (it.status === 'failed' && failedIds.has(it.accessId)) retryable.add(i);
  });

  if (timeline.length === 0) {
    return <p className="text-body-sm text-text-secondary">No decisions recorded yet.</p>;
  }

  return (
    <ol className="m-0 list-none p-0">
      {timeline.map((item, i) => {
        const first = i === 0;
        const last = i === timeline.length - 1;
        const node = timelineNodeMeta(item);
        return (
          <TimelineItem
            key={timelineKey(item, i)}
            icon={node.icon}
            tone={node.tone}
            first={first}
            last={last}
          >
            {item.kind === 'setup' ? (
              <SetupAuditCard entry={item.entry} />
            ) : item.kind === 'revocation' ? (
              <RevocationOutcomeCard
                item={item}
                onRetry={onRetryRevocation && retryable.has(i) ? () => onRetryRevocation(item.accessId) : undefined}
              />
            ) : (
              <SubmittedDecisionCard item={item} failedIds={failedIds} />
            )}
          </TimelineItem>
        );
      })}
    </ol>
  );
}

function timelineKey(item: AuditTimelineItem, i: number): string {
  if (item.kind === 'setup') return `${item.entry.at}-${item.entry.action}-${i}`;
  return `${item.kind}-${item.at}-${i}`;
}

function timelineNodeMeta(item: AuditTimelineItem): {
  icon: React.ReactNode;
  tone: TimelineTone;
} {
  if (item.kind === 'submitted') {
    return { icon: <CheckCircleOutlined sx={{ fontSize: 18 }} />, tone: 'success' };
  }
  if (item.kind === 'revocation') {
    // The icon says the outcome, like the colour: done, failed, or still running.
    const o = RESULT_META[item.status];
    const icon =
      o.tone === 'success' ? (
        <CheckCircleOutlined sx={{ fontSize: 18 }} />
      ) : o.tone === 'danger' ? (
        <ErrorOutline sx={{ fontSize: 18 }} />
      ) : (
        <SyncOutlined sx={{ fontSize: 18 }} />
      );
    return { icon, tone: o.tone };
  }
  if (item.entry.action === 'Violation detected') {
    return { icon: <ReportProblemOutlined sx={{ fontSize: 18 }} />, tone: 'warning' };
  }
  return { icon: <PersonAddOutlined sx={{ fontSize: 18 }} />, tone: 'info' };
}

function AuditTimestamp({ at, className }: { at: string; className?: string }) {
  return (
    <time
      dateTime={at}
      className={['block text-body-sm-strong tabular-nums text-text-primary', className].filter(Boolean).join(' ')}
    >
      {formatDateTime(at)}
    </time>
  );
}

function setupChip(action: string): { intent: 'info' | 'warning'; label: string } {
  if (action === 'Violation detected') return { intent: 'warning', label: 'Detected' };
  return { intent: 'info', label: 'Assigned' };
}

function SetupAuditCard({ entry }: { entry: SodReview['audit'][number] }) {
  const chip = setupChip(entry.action);
  return (
    <article className="rounded-xl bg-subtle p-4">
      <CardHeader
        at={entry.at}
        performer={entry.actor}
        chip={<StatusChip dot={false} intent={chip.intent} label={chip.label} />}
      />
      <div className="mt-3">
        <p className="text-body-sm-strong text-text-primary">{entry.action}</p>
        {entry.detail ? (
          <p className="mt-1.5 text-caption leading-5 text-text-secondary">{entry.detail}</p>
        ) : null}
      </div>
    </article>
  );
}

function SubmittedDecisionCard({
  item,
  failedIds,
}: {
  item: Extract<AuditTimelineItem, { kind: 'submitted' }>;
  failedIds: Set<string>;
}) {
  const removedSet = new Set(item.removedAccessIds);
  const accessToRemove = item.removedAccessIds
    .map(getAccess)
    .filter(Boolean) as NonNullable<ReturnType<typeof getAccess>>[];

  return (
    <article className="rounded-xl bg-subtle p-4">
      <CardHeader
        at={item.at}
        performer={item.actor}
        chip={<StatusChip dot={false} intent="success" label="Submitted" />}
      />

      <div className="mt-3 space-y-4">
        {accessToRemove.length > 0 && (
          <section>
            <h4 className="mb-2 text-overline uppercase text-text-tertiary">
              Access revoked <span className="tabular-nums">({accessToRemove.length})</span>
            </h4>
            <ul className="space-y-1.5">
              {accessToRemove.map((a) => {
                const n = item.removedRules.filter((r) => r.accessIds.includes(a.id)).length;
                return (
                  <li
                    key={a.id}
                    className="flex items-center gap-2.5 rounded-lg border border-border-subtle bg-surface px-2.5 py-2"
                  >
                    <AccessLead access={a} size={20} />
                    <div className="flex min-w-0 flex-1 items-center gap-1.5 text-caption">
                      <span className="min-w-0 truncate">
                        {accessAppName(a) ? <span className="text-text-tertiary">{a.appName} </span> : null}
                        <span className="font-emphasis text-text-primary">{a.name}</span>
                      </span>
                      <AccessDetailsTip access={a} />
                    </div>
                    {n > 0 ? (
                      <span className="shrink-0 text-caption text-text-tertiary">
                        Resolved {n} Access Combination Violation{n === 1 ? '' : 's'}
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {item.removedRules.length > 0 && (
          <section>
            <h4 className="mb-2 text-overline uppercase text-text-tertiary">
              Resolved by revoking access <span className="tabular-nums">({item.removedRules.length})</span>
            </h4>
            <div className="space-y-2">
              {item.removedRules.map((rule) => (
                <DecisionRuleCard
                  key={rule.id}
                  rule={rule}
                  removedSet={removedSet}
                  kind="removed"
                  removeJustification={item.removeJustification}
                  failedIds={failedIds}
                />
              ))}
            </div>
          </section>
        )}

        {item.acceptedRules.length > 0 && (
          <section>
            <h4 className="mb-2 text-overline uppercase text-text-tertiary">
              Resolved by accepting risk <span className="tabular-nums">({item.acceptedRules.length})</span>
            </h4>
            <div className="space-y-2">
              {item.acceptedRules.map(({ rule, acceptance }) => (
                <DecisionRuleCard
                  key={rule.id}
                  rule={rule}
                  removedSet={removedSet}
                  kind="accepted"
                  acceptance={acceptance}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </article>
  );
}

type RevocationItem = Extract<AuditTimelineItem, { kind: 'revocation' }>;

/** Each revocation's result is a lifecycle state: chip with its dot (ADR-0022), node tone and icon. */
const RESULT_META = {
  revoked: { intent: 'success', tone: 'success', label: 'Revoked' },
  failed: { intent: 'danger', tone: 'danger', label: 'Failed' },
  inProgress: { intent: 'info', tone: 'info', label: 'In Progress' },
} as const;

/**
 * One revocation, carried out by the platform. Submitting "revoke" is a request; the target
 * application can still refuse it, so each access gets its own event with its own time and
 * result, and the application's reason when it failed.
 */
function RevocationOutcomeCard({ item, onRetry }: { item: RevocationItem; onRetry?: () => void }) {
  const meta = RESULT_META[item.status];
  const a = getAccess(item.accessId);
  return (
    <article className="rounded-xl bg-subtle p-4">
      <CardHeader
        at={item.at}
        performer="System"
        chip={<StatusChip intent={meta.intent} label={meta.label} />}
      />
      <div className="mt-3">
        <p className="text-body-sm-strong text-text-primary">Access Revocation</p>
        <div className="mt-2 flex items-center gap-2.5 rounded-lg border border-border-subtle bg-surface px-2.5 py-2">
          {a ? <AccessLead access={a} size={20} /> : null}
          <div className="flex min-w-0 flex-1 items-center gap-1.5 text-caption">
            <span className="min-w-0 truncate">
              {a && accessAppName(a) ? <span className="text-text-tertiary">{a.appName} </span> : null}
              <span className="font-emphasis text-text-primary">{a?.name ?? item.accessId}</span>
            </span>
            {a ? <AccessDetailsTip access={a} /> : null}
          </div>
        </div>
        {item.status === 'failed' && item.error ? (
          <div className="mt-2">
            <InfoBanner
              tone="danger"
              title="Revocation Failed"
              description={item.error}
              action={
                onRetry ? (
                  <Button size="sm" variant="secondary" onClick={onRetry}>
                    Retry Revocation
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : null}
      </div>
    </article>
  );
}

function DecisionRuleCard({
  rule,
  removedSet,
  kind,
  acceptance,
  removeJustification,
  failedIds,
}: {
  rule: SodRule;
  removedSet: Set<string>;
  kind: 'removed' | 'accepted';
  acceptance?: AcceptedRisk;
  removeJustification?: string;
  /** Revocations the app refused (latest attempt failed). */
  failedIds?: Set<string>;
}) {
  // A combination clears once any one of its access is actually gone. If every revocation
  // meant to clear it was refused, it still holds: say so, not "Resolved".
  const toRevoke = rule.accessIds.filter((id) => removedSet.has(id));
  const revocationFailed =
    kind === 'removed' && toRevoke.length > 0 && toRevoke.every((id) => failedIds?.has(id));
  const revoked = rule.accessIds
    .filter((id) => removedSet.has(id))
    .map((id) => getAccess(id))
    .filter(Boolean) as NonNullable<ReturnType<typeof getAccess>>[];

  /*
   * An audit line names the full target: what kind of access, which one, in which application
   * ("Read Access" alone exists in Freshdesk and Google Workspace). The actor is the card's
   * header. One line: "Revoked entitlements Data Export (Salesforce) and Read Access (Google
   * Workspace)". The type leads when every item shares it, and goes on each item when they
   * differ ("technical role AdministratorAccess and entitlement Policy Write (AWS)").
   * Past tense, so sentence case.
   */
  const actionLabel =
    kind === 'removed'
      ? revoked.length === 0
        ? 'Access revoked'
        : `Revoked ${revokedAccessPhrase(revoked)}`
      : // The headline carries how long, once: the exact expiry when recorded, else the duration.
        acceptance?.untilAt
        ? `Risk accepted until ${formatUntil(acceptance.untilAt)}`
        : acceptance?.duration === 'permanent'
          ? 'Risk accepted permanently'
          : acceptance
            ? `Risk accepted for ${acceptance.duration} days`
            : 'Risk accepted';

  const justification =
    kind === 'removed'
      ? removeJustification?.trim() ?? ''
      : acceptance?.justification.trim() ?? '';

  return (
    <div className="rounded-lg border border-border-subtle bg-surface p-3">
      <div className="mb-2 flex items-center gap-2 text-caption">
        <span className="font-emphasis text-text-primary">{rule.code}</span>
        <span className="ml-auto shrink-0">
          {revocationFailed ? (
            <StatusChip intent="danger" label="Revocation Failed" />
          ) : (
            <RuleStatusPill status={kind === 'accepted' ? 'risk-accepted' : 'resolved'} />
          )}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {rule.accessIds.map((aid, idx) => {
          const a = getAccess(aid);
          if (!a) return null;
          const revoking = removedSet.has(aid);
          return (
            <React.Fragment key={aid}>
              {idx > 0 && (
                <span className="text-caption-strong text-text-tertiary">AND</span>
              )}
              <span
                className={[
                  'inline-flex items-center gap-1.5 rounded-md bg-subtle py-1 pl-1 pr-2 text-caption',
                  revoking ? 'text-[var(--ds-color-status-danger-fg)]' : '',
                ].join(' ')}
              >
                <AccessLead access={a} size={16} tile="surface" />
                {accessAppName(a) ? <span className={revoking ? '' : 'text-text-tertiary'}>{a.appName}</span> : null}
                <span className={['font-emphasis', revoking ? '' : 'text-text-primary'].join(' ')}>
                  {a.name}
                </span>
                <AccessDetailsTip access={a} />
              </span>
            </React.Fragment>
          );
        })}
      </div>

      <div className="mt-2.5 rounded-md bg-subtle px-2.5 py-2.5">
        <div className="flex items-start gap-2">
          <span
            // Grey: the icon names the kind of resolution (bin = revoked, shield = risk
            // accepted); the Resolved / Risk Accepted chip above carries the state.
            className="mt-0.5 shrink-0 text-icon"
          >
            {kind === 'removed' ? (
              <DeleteOutline sx={{ fontSize: 16 }} />
            ) : (
              <ShieldOutlined sx={{ fontSize: 16 }} />
            )}
          </span>
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="text-body-sm-strong leading-5 text-text-primary">{actionLabel}</p>
            {justification ? (
              <p className="border-t border-border-subtle pt-1.5 text-caption leading-5 text-text-secondary">
                {justification}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function CardHeader({
  at,
  performer,
  chip,
}: {
  at: string;
  performer: string;
  chip: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-border-subtle pb-3">
      <div className="min-w-0">
        <AuditTimestamp at={at} />
        <p className="mt-1 text-caption text-text-tertiary">{performer}</p>
      </div>
      <div className="shrink-0">{chip}</div>
    </div>
  );
}

export default DecisionHistoryTimeline;
