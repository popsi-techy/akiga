'use client';

import * as React from 'react';
import WarningRounded from '@mui/icons-material/WarningRounded';
import ChevronRight from '@mui/icons-material/ChevronRight';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import DoNotDisturbOn from '@mui/icons-material/DoNotDisturbOnOutlined';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import PendingOutlined from '@mui/icons-material/PendingOutlined';
import Sync from '@mui/icons-material/Sync';
import { AppIcon, Tooltip } from '@ds/components';
import { infoIcon } from '@/components/product/directory/infoIcons';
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
import { itemOutcome } from './flowVocabulary';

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

  // The state as an icon, as the certification review list marks a decision: the word and
  // the when are in its tooltip, so the row stays one line.
  const Mark = canceled
    ? DoNotDisturbOn
    : failed
        ? ErrorOutline
        : complete || rejected
          ? CheckCircleOutline
          : view.currentStage === 'provisioning'
            ? Sync
            : PendingOutlined;
  const markColor = canceled
    ? 'var(--ds-color-icon-default)'
    : failed
      ? 'var(--ds-color-status-danger-fill)'
      : complete || rejected
        ? 'var(--ds-color-status-success-fill)'
        : view.currentStage === 'provisioning'
          ? 'var(--ds-color-status-info-fill)'
          : 'var(--ds-color-status-warning-fill)';
  // A rejected line is finished too: the mark says Completed, the tooltip keeps the outcome.
  const markText = rejected ? 'Completed (Rejected)' : outcome.label;
  const markLabel = detail ? `${markText} · ${detail}` : markText;

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={selected ? 'true' : undefined}
      className={[
        // The certification review list row: no outline at rest, grey on hover, brand border when selected.
        'flex w-full items-center gap-2.5 rounded-md border px-2.5 py-2 text-left transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
        selected ? 'border-brand' : 'border-transparent hover:bg-surface-hover',
      ].join(' ')}
    >
      {item.resourceType === 'application' ? (
        <AppIcon app={item.resourceName} logoFrom={item.appType} size={18} variant="plain" />
      ) : (
        <span className="inline-flex shrink-0 text-icon" aria-hidden>
          {item.resourceType === 'role' ? infoIcon.technicalRole : infoIcon.entitlement}
        </span>
      )}
      <span className="min-w-0 flex-1 truncate text-body-sm text-text-primary" title={item.resourceName}>
        {item.resourceName}
      </span>
      {view.sodConflict && (
        <WarningRounded
          aria-label="Includes an SoD policy violation"
          titleAccess={view.sodSummary ?? 'Includes an SoD policy violation'}
          sx={{ fontSize: 16, color: 'var(--ds-color-status-warning-fill)' }}
          className="shrink-0"
        />
      )}
      <Tooltip title={markLabel}>
        <Mark sx={{ fontSize: 18, color: markColor }} className="shrink-0" aria-label={markLabel} />
      </Tooltip>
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
