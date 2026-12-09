'use client';

import * as React from 'react';
import WarningRounded from '@mui/icons-material/WarningRounded';
import ChevronRight from '@mui/icons-material/ChevronRight';
import { AppIcon } from '@ds/components';
import { ApplicationTip } from '@/components/product/directory';
import { AccessDetailsTip } from '@/components/product/sod/AccessDetails';
import { listApplications } from '@/data/directory';
import { formatDateTime } from '@/lib/datetime';
import {
  type GovernanceRequestItem,
  type ItemFlowProgress,
  STAGE_LABEL,
  itemProvisioningFailed,
  visibleApprovalLevels,
  itemRejected,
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

  // A settled line shows when it settled; a running one, its level and SLA time left.
  const finishedAt = view.stages.find((s) => s.id === 'provisioning')?.completedAt ?? view.closedAt;
  // A failed line is not late, it is stuck: it says when the grant failed, not an SLA clock.
  const failed = itemProvisioningFailed(view);
  // A canceled line that had not landed stops where it was: grey, with when it was canceled.
  const canceled = !complete && Boolean(view.canceled);
  const failedAt = view.failure?.occurredAt ?? view.stages.find((s) => s.id === 'provisioning')?.startedAt;
  // A rejected line — by an approver or by the SLA rule — ended at approval; nothing landed.
  const rejected = !canceled && itemRejected(view);
  const rejectedAt = view.stages.find((s) => s.id === 'approval')?.completedAt;
  const slaColor = canceled
    ? 'var(--ds-color-text-secondary)'
    : rejected
    ? 'var(--ds-color-status-danger-fg)'
    : complete
    ? 'var(--ds-color-status-success-fg)'
    : failed || slaStatus === 'breached'
      ? 'var(--ds-color-status-danger-fg)'
      : slaStatus === 'at_risk'
        ? 'var(--ds-color-status-warning-fg)'
        : 'var(--ds-color-text-secondary)';

  // Where the line is now: the approval level it waits on, else the stage it is in.
  const levelNow = view.currentStage === 'approval' ? visibleApprovalLevels(view).length : 0;
  const whereNow = canceled ? 'Canceled' : rejected ? 'Rejected' : complete ? 'Completed' : levelNow > 0 ? `Level ${levelNow}` : STAGE_LABEL[view.currentStage];

  /**
   * The fact beside the chip. The chip already says the state, so this is only the when:
   * the date a settled line settled, or — while approvers still owe it — the level and the
   * time left on its SLA.
   */
  const approvedAt = view.stages.find((s) => s.id === 'approval')?.completedAt;
  const settledAt = canceled
    ? view.canceled!.at
    : rejected
      ? rejectedAt
      : complete
        ? finishedAt
        : failed
          ? failedAt
          : view.currentStage === 'provisioning'
            ? approvedAt
            : undefined;
  const live = !canceled && !rejected && !complete && !failed && view.currentStage === 'approval';
  const detail = live ? `${whereNow} · ${slaClock}` : settledAt ? formatDateTime(settledAt) : '';
  const detailColor = live ? slaColor : 'var(--ds-color-text-secondary)';

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={selected ? 'true' : undefined}
      className={[
        'group flex w-full items-center gap-3 rounded-lg border bg-surface px-3.5 py-3 text-left transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
        // The brand border is the whole selected signal, as before; hover firms the border.
        selected ? 'border-brand' : 'border-border hover:border-border-strong',
      ].join(' ')}
    >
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

      {/* The name, then its state chip and when — one caption line. */}
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-1.5 text-body-sm-strong text-text-primary">
          <span className="min-w-0 truncate" title={item.resourceName}>
            {item.resourceName}
          </span>
          <ItemInfoTip item={item} riskScore={view.riskScore} insideControl />
          {view.sodConflict && (
            <WarningRounded
              aria-label="Includes an SoD policy violation"
              titleAccess={view.sodSummary ?? 'Includes an SoD policy violation'}
              sx={{ fontSize: 16, color: 'var(--ds-color-status-warning-fill)' }}
            />
          )}
        </span>
        <span className="mt-1 flex min-w-0 items-center gap-2 text-caption">
          <ToneChip tone={tone} label={outcome.label} />
          {detail && (
            <span className="min-w-0 truncate tabular-nums" style={{ color: detailColor }} title={detail}>
              {detail}
            </span>
          )}
        </span>
      </span>

      {/* The same chevron as the certification review rail: plain, 18px, ink, unchanged when
          selected — the brand border alone marks the selected item. */}
      <ChevronRight sx={{ fontSize: 18 }} className="shrink-0 text-icon" aria-hidden />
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
