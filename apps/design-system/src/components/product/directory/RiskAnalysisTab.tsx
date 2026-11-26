'use client';

import * as React from 'react';
import Link from 'next/link';
import GppMaybeOutlined from '@mui/icons-material/GppMaybeOutlined';
import GppGoodOutlined from '@mui/icons-material/GppGoodOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import Groups from '@mui/icons-material/Groups';
import GppMaybe from '@mui/icons-material/GppMaybe';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import { Button, Card, DonutChart, EmptyState, IconTile } from '@ds/components';
import { getReview, listAllReviewRows } from '@/data/sod';
import type { MyReviewRow, Severity } from '@/data/sod-types';
import { PEER_CLASS, PEER_CLASS_ORDER, type PeerClass } from '@/data/peer-groups';
import { ReviewerStatusPillV3, SeverityChip } from '@/components/product/sod/labels';
import { usePeerRisk } from '@/components/product/peer/PeerAccessCompare';
import { PeerAnalysisV2Tab } from '@/components/product/peer/PeerAnalysisV2';
import { formatDate } from '@/lib/datetime';

const VIOLATIONS_HREF = '/iga/sod-policy-violations';

const SEVERITY_ORDER: Severity[] = ['critical', 'high', 'medium', 'low'];
const SEVERITY_LABEL: Record<Severity, string> = { critical: 'Critical', high: 'High', medium: 'Medium', low: 'Low' };
const SEVERITY_MARK: Record<Severity, string> = {
  critical: 'var(--ds-color-status-danger-mark)',
  high: 'var(--ds-color-status-caution-mark)',
  medium: 'var(--ds-color-status-warning-mark)',
  low: 'var(--ds-color-status-info-mark)',
};
const CLASS_MARK: Record<PeerClass, string> = {
  extreme: 'var(--ds-color-status-danger-mark)',
  rare: 'var(--ds-color-status-caution-mark)',
  uncommon: 'var(--ds-color-status-warning-mark)',
  common: 'var(--ds-color-status-success-mark)',
};

/**
 * One chart card, the product's own: the framed DS Card with a filled icon, the title and a one-line
 * read as its subtitle, and the donut centred under it, as on All Identities.
 */
function ChartCard({ title, summary, icon, children }: { title: string; summary: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card title={title} subtitle={summary} icon={icon}>
      <div className="flex h-full items-center justify-center">{children}</div>
    </Card>
  );
}

/** When an accepted risk runs out. Empty for a violation nobody has accepted. */
function expiryOf(v: MyReviewRow): string {
  const accepted = Object.values(getReview(v.id)?.acceptedRules ?? {});
  if (accepted.length) {
    const ends = accepted
      .filter((a) => a.duration !== 'permanent')
      // `untilAt` is a local wall-clock stamp; without one the date is the acceptance plus its bucket.
      .map((a) => a.untilAt?.slice(0, 10) ?? new Date(Date.parse(a.at) + (a.duration as number) * 86_400_000).toISOString().slice(0, 10));
    if (!ends.length) return 'Risk accepted · Permanent';
    return `Risk accepted until ${formatDate(ends.sort()[0])}`;
  }
  return '';
}

/**
 * Risk Analysis — the two ways a user identity's access can be risky, read top to bottom:
 *
 * 1. Two charts side by side: active SoD violations by severity, and how this person's access
 *    compares with their peers. A glance answers "is there a problem, and of which kind".
 * 2. **SoD Violations**: the list behind the first chart. Definite conflicts, so they lead.
 * 3. **Peer Analysis**: the list behind the second chart, one card per peer group.
 */
export function RiskAnalysisTab({ identityId, email }: { identityId: string; email: string; name: string }) {
  const [showResolved, setShowResolved] = React.useState(false);

  // The SoD store lives in this browser, so it is read after mount.
  const [violations, setViolations] = React.useState<MyReviewRow[] | null>(null);
  React.useEffect(() => {
    setViolations(
      listAllReviewRows()
        .filter((r) => r.userEmail.toLowerCase() === email.toLowerCase())
        // Most recent first.
        .sort((a, b) => b.detectedAt.localeCompare(a.detectedAt)),
    );
  }, [email]);

  const peer = usePeerRisk(identityId, 0);
  const active = (violations ?? []).filter((v) => v.reviewerStatus !== 'completed');
  const resolved = (violations ?? []).filter((v) => v.reviewerStatus === 'completed');
  const listed = showResolved ? [...active, ...resolved] : active;

  // Each access item once, at its least common class across the peer groups large enough to trust.
  const accessClass = new Map<string, PeerClass>();
  for (const view of peer.views) {
    if (view.small) continue;
    for (const stat of view.stats) {
      const seen = accessClass.get(stat.key);
      if (!seen || PEER_CLASS_ORDER.indexOf(stat.peerClass) < PEER_CLASS_ORDER.indexOf(seen)) {
        accessClass.set(stat.key, stat.peerClass);
      }
    }
  }
  const classCount = (c: PeerClass) => [...accessClass.values()].filter((x) => x === c).length;
  const severityCount = (sev: Severity) => active.filter((v) => v.severity === sev).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 md:grid-cols-2">
        <ChartCard
          title="SoD Violations by Severity"
          icon={<GppMaybe />}
          summary={
            violations === null
              ? 'Checking segregation of duties policies.'
              : active.length
                ? `${active.length} active ${active.length === 1 ? 'violation needs' : 'violations need'} review.`
                : 'No policy finds a conflict in this access.'
          }
        >
          {active.length ? (
            <DonutChart
              size={152}
              thickness={14}
              centerValue={active.length}
              centerLabel="Active"
              ariaLabel={`${active.length} active SoD violations by severity`}
              segments={SEVERITY_ORDER.map((sev) => ({ label: SEVERITY_LABEL[sev], value: severityCount(sev), color: SEVERITY_MARK[sev] }))}
            />
          ) : (
            <EmptyState icon={<GppGoodOutlined />} title="No Active Violations" description="Nothing to review for this user identity." />
          )}
        </ChartCard>

        <ChartCard
          title="Access Compared With Peers"
          icon={<Groups />}
          summary={
            accessClass.size
              ? `${peer.outliers} of ${accessClass.size} access items are rare or unique among their peers.`
              : 'This user identity is not in a peer group large enough to compare.'
          }
        >
          {accessClass.size ? (
            <DonutChart
              size={152}
              thickness={14}
              centerValue={peer.outliers}
              centerLabel="Outliers"
              ariaLabel={`${peer.outliers} of ${accessClass.size} access items are outliers among peers`}
              segments={PEER_CLASS_ORDER.map((c) => ({ label: PEER_CLASS[c].label, value: classCount(c), color: CLASS_MARK[c] }))}
            />
          ) : (
            <EmptyState icon={<GroupsOutlined />} title="No Peer Comparison" description="Peer groups need enough members to compare against." />
          )}
        </ChartCard>
      </div>

      <section id="risk-sod" aria-label="SoD Violations" className="scroll-mt-4">
        <h2 className="mb-3 text-body-strong text-text-primary">SoD Violations{violations ? ` (${active.length})` : ''}</h2>
        {violations === null ? (
          <div aria-busy="true" className="h-[68px] animate-pulse rounded-lg border border-border bg-subtle" />
        ) : listed.length === 0 ? (
          <div className="rounded-lg border border-border bg-surface">
            <EmptyState
              icon={<GppGoodOutlined />}
              title="No Active SoD Violations"
              description={
                resolved.length
                  ? `No segregation of duties policy finds a conflict in this user identity's access right now. ${resolved.length} resolved ${resolved.length === 1 ? 'violation is' : 'violations are'} in the history.`
                  : "No segregation of duties policy finds a conflict in this user identity's access."
              }
              action={
                resolved.length ? (
                  <Button variant="secondary" size="sm" onClick={() => setShowResolved(true)}>
                    Show Resolved ({resolved.length})
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <>
            <ul className="overflow-hidden rounded-lg border border-border bg-surface">
              {listed.map((v) => {
                const expiry = expiryOf(v);
                return (
                  <li key={v.id} className="border-b border-border last:border-b-0">
                    <Link
                      href={`${VIOLATIONS_HREF}/${v.id}`}
                      // A new tab, so the identity being reviewed stays open behind it.
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${v.policyNames.join(', ')} (opens in a new tab)`}
                      className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle"
                    >
                      <IconTile icon={<GppMaybeOutlined />} tone={v.reviewerStatus === 'completed' ? 'neutral' : 'danger'} size="md" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-body-sm-medium text-text-primary" title={v.policyNames.join(', ')}>
                          {v.policyNames.join(', ')}
                        </span>
                        <span className="block truncate text-caption text-text-secondary">
                          {v.ruleCount} conflicting {v.ruleCount === 1 ? 'combination' : 'combinations'} · Detected{' '}
                          {formatDate(v.detectedAt)}
                        </span>
                      </span>
                      <SeverityChip severity={v.severity} score={v.riskScore} />
                      <span className="w-[112px] shrink-0">
                        <ReviewerStatusPillV3 status={v.reviewerStatus} />
                      </span>
                      {expiry ? (
                        <span className="hidden shrink-0 truncate text-caption text-text-secondary lg:block" title={expiry}>
                          {expiry}
                        </span>
                      ) : null}
                      <OpenInNewOutlined sx={{ fontSize: 16 }} className="shrink-0 text-icon" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
            {resolved.length ? (
              <div className="mt-2 flex justify-center">
                <Button variant="tertiary" size="sm" onClick={() => setShowResolved((s) => !s)}>
                  {showResolved ? 'Hide Resolved' : `Show Resolved (${resolved.length})`}
                </Button>
              </div>
            ) : null}
          </>
        )}
      </section>

      <section id="risk-peers" aria-label="Peer Analysis" className="scroll-mt-4">
        <h2 className="mb-3 text-body-strong text-text-primary">Peer Analysis</h2>
        <PeerAnalysisV2Tab identityId={identityId} embedded />
      </section>
    </div>
  );
}

export default RiskAnalysisTab;
