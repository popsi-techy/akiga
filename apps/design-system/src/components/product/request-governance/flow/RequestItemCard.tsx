'use client';

import * as React from 'react';
import WarningRounded from '@mui/icons-material/WarningRounded';
import { AppIcon } from '@ds/components';
import { ApplicationTip, RiskScoreChip } from '@/components/product/directory';
import { AccessDetailsTip } from '@/components/product/sod/AccessDetails';
import { listApplications } from '@/data/directory';
import { formatDateTime } from '@/lib/datetime';
import {
  type GovernanceRequestItem,
  type ItemFlowProgress,
  STAGE_LABEL,
  itemProvisioningFailed,
  slaSpentPercent,
  visibleApprovalLevels,
} from '@/data/request-governance';
import { ResourceTypeAvatar } from '../labels';
import { ToneChip, itemOutcome } from './flowVocabulary';

/**
 * One cart line in the rail.
 *
 * Three bands, in the order a reader uses them: **what it is**, **how far it has got**,
 * **where it stands**. The rail's job is to let someone pick the line worth opening, and
 * that decision is made top-down.
 *
 * The previous card had two left edges — the name began at 44px, hung off its mark, while
 * every row under it began at the card's own 16px — so nothing in it lined up with
 * anything else. It also spent four evenly-spaced bands on four facts, one of them a lone
 * chip on a row of its own, which is a form rather than a card: with every band the same
 * height and the same weight, nothing led and the eye had to read all four to find the one
 * it wanted.
 *
 * Now there is one text column hung off one mark, and the bands are unequal on purpose —
 * identity sits tight, then a wider gap, then the two metadata rows.
 *
 * The whole card is the control: a list row that happens to be drawn as a card, so the
 * affordance is the card, not a link inside it.
 */
export function RequestItemCard({
  item,
  progress,
  selected,
  onSelect,
}: {
  item: GovernanceRequestItem;
  progress: ItemFlowProgress;
  selected: boolean;
  onSelect: () => void;
}) {
  const { view, complete, slaStatus, slaClock } = progress;
  const outcome = itemOutcome(view, slaStatus);
  const tone = outcome.tone;

  /** What the thing is, in a sentence, clamped to two lines. */
  const description = item.resourceDetail ?? null;
  /**
   * The clock, in the same register whether the line is running or done.
   *
   * A running line says how long it has — "51h 8m left", "63h 59m overdue". A finished one
   * used to say "SLA met", which is the raw field name the service-desk tools expose
   * (ServiceNow and Jira Service Management both surface Met/Breached verbatim) and reads
   * as a system value rather than as something that happened. It also broke the pairing:
   * every other state in this slot is a sentence about time.
   *
   * Done, it says when, in green: the moment the line landed is the fact a reader looks up
   * later, and a finished line reads as finished whether or not it beat its target.
   */
  const finishedAt = view.stages.find((s) => s.id === 'provisioning')?.completedAt ?? view.closedAt;
  // A failed line is not late, it is stuck: it says when the grant failed, not an SLA clock.
  const failed = itemProvisioningFailed(view);
  // A canceled line that had not landed stops where it was: grey, with when it was canceled.
  const canceled = !complete && Boolean(view.canceled);
  const failedAt = view.failure?.occurredAt ?? view.stages.find((s) => s.id === 'provisioning')?.startedAt;
  const clock = canceled
    ? `Canceled ${formatDateTime(view.canceled!.at)}`
    : complete
    ? finishedAt
      ? `Completed ${formatDateTime(finishedAt)}`
      : 'Completed'
    : failed
      ? failedAt
        ? `Failed ${formatDateTime(failedAt)}`
        : 'Failed'
      : slaClock;

  const slaColor = canceled
    ? 'var(--ds-color-text-secondary)'
    : complete
    ? 'var(--ds-color-status-success-fg)'
    : failed || slaStatus === 'breached'
      ? 'var(--ds-color-status-danger-fg)'
      : slaStatus === 'at_risk'
        ? 'var(--ds-color-status-warning-fg)'
        : 'var(--ds-color-text-secondary)';

  // Where the line is now: the approval level it waits on, else the stage it is in.
  const levelNow = view.currentStage === 'approval' ? visibleApprovalLevels(view).length : 0;
  const whereNow = canceled ? 'Canceled' : complete ? 'Completed' : levelNow > 0 ? `Level ${levelNow}` : STAGE_LABEL[view.currentStage];

  // Share of the SLA window used while the line runs. A finished line is a full green bar and
  // a failed one a full red bar: both are where they will stay, whatever the clock spent.
  const spent = complete || failed || canceled ? 100 : slaSpentPercent(view, Date.now());
  const barColor = canceled
    ? 'var(--ds-color-border-strong)'
    : complete
    ? 'var(--ds-color-status-success-fill)'
    : failed || slaStatus === 'breached'
      ? 'var(--ds-color-status-danger-fill)'
      : slaStatus === 'at_risk'
        ? 'var(--ds-color-status-warning-fill)'
        : 'var(--ds-color-status-info-fill)';

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={selected ? 'true' : undefined}
      className={[
        'w-full rounded-lg border bg-surface p-3.5 text-left transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
        // The brand border is the whole selected signal.
        selected ? 'border-brand' : 'border-border hover:border-border-strong',
      ].join(' ')}
    >
      {/* 1 — the mark and where the line stands, on one row. */}
      <div className="flex items-start justify-between gap-3">
        {item.resourceType === 'role' ? (
          <ResourceTypeAvatar type="role" name={item.resourceName} />
        ) : (
          <AppIcon
            app={item.resourceType === 'application' ? item.resourceName : item.appName}
            logoFrom={item.appType}
            size={28}
            variant="outlined"
          />
        )}
        <ToneChip tone={tone} label={outcome.label} />
      </div>

      {/* 2 — what it is: the name with its details behind the info icon, then a two-line
          description. */}
      <p className="mt-2.5 flex min-w-0 items-center gap-1.5 text-body-medium text-text-primary">
        <span className="min-w-0 truncate" title={item.resourceName}>
          {item.resourceName}
        </span>
        <ItemInfoTip item={item} riskScore={view.riskScore} insideControl />
      </p>
      {description && (
        <p className="mt-0.5 line-clamp-2 text-caption text-text-secondary" title={description}>
          {description}
        </p>
      )}

      <p className="mt-2 flex items-center gap-2 text-caption text-text-secondary">
        Risk Score
        <RiskScoreChip score={view.riskScore} />
      </p>

      {/* 3 — time against the SLA, with the clock under it. The bar is time, not stages: a
          workflow branches on conditions, so the stages still to come are unknown and a stage
          count would be a guess. Full and red once the SLA is breached. The heading's right
          side names the stage the line is at now, which is known. */}
      <div className="mt-2.5 rounded-md bg-subtle px-2.5 py-2">
        <p className="mb-1.5 flex items-baseline justify-between gap-2 text-caption">
          <span className="text-caption-medium text-text-primary">Progress</span>
          <span className="truncate text-text-secondary">{whereNow}</span>
        </p>
        <div className="h-1 overflow-hidden rounded-pill" style={{ background: 'var(--ds-color-border-default)' }} aria-hidden>
          <span className="block h-full rounded-pill" style={{ width: `${Math.max(spent, 2)}%`, background: barColor }} />
        </div>
        <p className="mt-1.5 tabular-nums text-caption" style={{ color: slaColor }}>
          {clock}
        </p>
      </div>

      {/* 4 — what the reviewer should know before opening it. */}
      {view.sodConflict && (
        <p
          className="mt-1.5 flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-caption text-text-primary"
          style={{ backgroundColor: 'var(--ds-color-status-warning-subtle)', borderColor: 'var(--ds-color-status-warning-border)' }}
          title={view.sodSummary ?? undefined}
        >
          <WarningRounded aria-hidden sx={{ fontSize: 16, color: 'var(--ds-color-status-warning-fill)' }} />
          Includes an SoD policy violation
        </p>
      )}
    </button>
  );
}

/**
 * The info icon for a requested item, opening the existing item-info hover card: the access
 * card for an entitlement or role, the directory's application card for an application.
 */
export function ItemInfoTip({
  item,
  riskScore,
  insideControl = false,
}: {
  item: GovernanceRequestItem;
  riskScore: number;
  /** Set when the icon sits inside a button, such as the rail card. */
  insideControl?: boolean;
}) {
  const app = React.useMemo(
    () => (item.resourceType === 'application' ? listApplications().find((a) => a.name === item.resourceName) : undefined),
    [item.resourceType, item.resourceName],
  );
  if (item.resourceType === 'application') return app ? <ApplicationTip app={app} /> : null;
  return (
    <AccessDetailsTip
      insideControl={insideControl}
      access={{
        id: item.id,
        name: item.resourceName,
        appId: '',
        appName: item.appName ?? '',
        type: item.resourceType === 'role' ? 'technicalRole' : 'entitlement',
        description: item.resourceDetail,
        risk: riskScore,
      }}
    />
  );
}
