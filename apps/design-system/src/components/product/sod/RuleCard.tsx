'use client';

import * as React from 'react';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import { Card } from '@ds/components';
import { clearedByRemoval, getAccess } from '@/data/sod';
import type { AcceptedRisk, SodAccess, SodReview, SodRule } from '@/data/sod-types';
import { AccessDetailsTip } from './AccessDetails';
import { AccessChip as AccessMark, formatUntil } from './labels';
import { RuleStatusPill, type RuleUiStatus } from './resolution-ui';

/**
 * Access chip — app tile + app name + access name, as it appears inside an
 * access combination, plus the info tip that opens the details card.
 *
 * Pill outer instead of `rounded-md`: the chip and the tile both used the same
 * 8px radius, which on a 24px chip and a 16px tile read as two competing
 * squircles with no hierarchy. A pill outer keeps the round/square contrast
 * unambiguous and matches the removal-step chip.
 *
 * `pl-1.5` is load-bearing: with a pill, the tile's top-left corner lands only
 * 0.4px inside the curve at `pl-1`, so it reads as touching the edge.
 */
export function AccessChip({ access, danger = false }: { access: SodAccess; danger?: boolean }) {
  return (
    <AccessMark appName={access.appName} name={access.name} type={access.type} danger={danger}>
      <AccessDetailsTip access={access} />
    </AccessMark>
  );
}

/** A combination's final status, from the decisions saved on the review, never from a draft. */
export function finalRuleStatus(review: SodReview, rule: SodRule): RuleUiStatus {
  if (review.acceptedRules[rule.id]?.justification?.trim()) return 'risk-accepted';
  return clearedByRemoval(rule.accessIds, new Set(review.removedAccessIds)) ? 'resolved' : 'pending';
}

/** One access combination a policy forbids: its code, its status and the access it joins. */
export function RuleCard({
  rule,
  status,
  stagedAccessIds,
  acceptance,
}: {
  rule: SodRule;
  status: RuleUiStatus;
  stagedAccessIds?: Set<string>;
  /** Final risk-acceptance details (main / history page). */
  acceptance?: AcceptedRisk;
}) {
  /**
   * Prefer the exact expiry the reviewer chose over the coarse duration bucket —
   * "until Nov 4, 2026, 9:30 AM" is actionable in a way "90 days" is not, since it
   * says when the exception actually lapses. Seeded acceptances have no `untilAt`,
   * so they keep the duration.
   */
  const expiryLabel =
    acceptance == null
      ? null
      : acceptance.untilAt
        ? `until ${formatUntil(acceptance.untilAt)}`
        : acceptance.duration === 'permanent'
          ? 'Permanent'
          : `${acceptance.duration} days`;

  return (
    <Card padding="sm">
      <div className="mb-2 flex items-center gap-2 text-caption">
        <span className="font-emphasis text-text-primary">{rule.code}</span>
        <span className="ml-auto shrink-0">
          <RuleStatusPill status={status} />
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {rule.accessIds.map((aid, idx) => {
          const a = getAccess(aid);
          if (!a) return null;
          const danger = Boolean(stagedAccessIds?.has(aid));
          return (
            <React.Fragment key={aid}>
              {idx > 0 && <span className="text-caption-strong text-text-tertiary">AND</span>}
              <AccessChip access={a} danger={danger} />
            </React.Fragment>
          );
        })}
      </div>

      {acceptance ? (
        <div className="mt-2.5 rounded-md bg-subtle px-2.5 py-2.5">
          <div className="flex items-start gap-2">
            <span className="mt-0.5 shrink-0 text-[var(--ds-color-status-warning-fg)]">
              <ShieldOutlined sx={{ fontSize: 16 }} />
            </span>
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="text-body-sm-strong leading-5 text-text-primary">
                Risk accepted
                {expiryLabel ? ` · ${expiryLabel}` : ''}
              </p>
              {acceptance.justification.trim() && (
                <p className="border-t border-border-subtle pt-1.5 text-caption leading-5 text-text-secondary">
                  {acceptance.justification}
                </p>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
