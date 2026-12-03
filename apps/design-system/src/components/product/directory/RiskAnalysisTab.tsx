'use client';

import * as React from 'react';
import Link from 'next/link';
import GppMaybeOutlined from '@mui/icons-material/GppMaybeOutlined';
import GppGoodOutlined from '@mui/icons-material/GppGoodOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import Groups from '@mui/icons-material/Groups';
import GppMaybe from '@mui/icons-material/GppMaybe';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import { Avatar, Button, Card, CardLink, DataTable, DonutChart, Drawer, EmptyState, IconTile, type Column } from '@ds/components';
import { getReview, listAllReviewRows } from '@/data/sod';
import type { MyReviewRow, Severity } from '@/data/sod-types';
import { PEER_CLASS, PEER_CLASS_ORDER, type PeerClass, type PeerStat } from '@/data/peer-groups';
import { ReviewerStatusPillV3, SeverityChip } from '@/components/product/sod/labels';
import { AdoptionCell, TYPE_ICON, itemHref, usePeerRisk } from '@/components/product/peer/PeerAccessCompare';
import { PeerAccessMatrix } from '@/components/product/peer/PeerAccessMatrix';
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
function ChartCard({ title, icon, action, children }: { title: string; icon: React.ReactNode; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card title={title} icon={icon} action={action}>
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
 * 1. Two charts side by side: active SoD violations by risk score, and how this person's access
 *    compares with their peers. A glance answers "is there a problem, and of which kind".
 * 2. **SoD Violations**: the list behind the first chart. Definite conflicts, so they lead.
 * 3. **Peer Analysis**: the list behind the second chart, one card per peer group.
 */
/** One access item that almost none of a peer group holds, measured in the group where it is rarest. */
type ExtremeRow = PeerStat & { id: string; groupName: string };

export function RiskAnalysisTab({ identityId, email, name }: { identityId: string; email: string; name: string }) {
  const [showResolved, setShowResolved] = React.useState(false);
  // The full peer analysis (groups, filters, every access item) opens from the peer chart.
  const [peersOpen, setPeersOpen] = React.useState(false);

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
  // Extreme outliers only, each once, in the confident group where the fewest peers hold it.
  const extremeRows = new Map<string, ExtremeRow>();
  for (const view of peer.views) {
    if (view.small) continue;
    for (const stat of view.stats) {
      if (stat.peerClass !== 'extreme') continue;
      const seen = extremeRows.get(stat.key);
      if (!seen || stat.share < seen.share) extremeRows.set(stat.key, { ...stat, id: stat.key, groupName: view.group.name });
    }
  }
  const extreme = [...extremeRows.values()].sort((a, b) => a.share - b.share || (b.risk ?? 0) - (a.risk ?? 0));
  const extremeColumns: Column<ExtremeRow>[] = [
    {
      id: 'item',
      header: 'Access Item',
      sortable: true,
      width: '38%',
      value: (r) => r.name,
      render: (r) => (
        <span className="flex min-w-0 items-center gap-2.5">
          <Avatar name={r.name} size="s" kind="entity" icon={TYPE_ICON[r.type]} />
          <span className="block min-w-0">
            <span className="block truncate text-body-sm-medium text-text-primary" title={r.name}>
              {r.name}
            </span>
            <span className="block truncate text-caption text-text-secondary">
              {r.type}
              {r.context ? ` · ${r.context}` : ''}
            </span>
          </span>
        </span>
      ),
    },
    { id: 'group', header: 'Peer Group', sortable: true, width: '26%', value: (r) => r.groupName },
    { id: 'adoption', header: 'Peer Adoption', sortable: true, width: '24%', value: (r) => r.share, render: (r) => <AdoptionCell stat={r} /> },
    {
      id: 'actions',
      header: 'Actions',
      width: '12%',
      align: 'right',
      render: (r) => {
        const href = itemHref(r.key);
        return href ? (
          <Link
            href={href}
            // A new tab, so the identity being reviewed stays open behind it.
            target="_blank"
            rel="noopener noreferrer"
            title={`Open ${r.name}`}
            aria-label={`Open ${r.name} (opens in a new tab)`}
            className="ml-auto grid h-7 w-7 place-items-center rounded-md text-icon transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
          >
            <OpenInNewOutlined sx={{ fontSize: 16 }} />
          </Link>
        ) : null;
      },
    },
  ];
  const classCount = (c: PeerClass) => [...accessClass.values()].filter((x) => x === c).length;
  const severityCount = (sev: Severity) => active.filter((v) => v.severity === sev).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 md:grid-cols-2">
        <ChartCard
          title="SoD Violations by Risk Score"
          icon={<GppMaybe />}
        >
          {active.length ? (
            <DonutChart
              size={152}
              centerValue={active.length}
              centerLabel="Active"
              ariaLabel={`${active.length} active SoD violations by risk score`}
              segments={SEVERITY_ORDER.map((sev) => ({ label: SEVERITY_LABEL[sev], value: severityCount(sev), color: SEVERITY_MARK[sev] }))}
            />
          ) : (
            <EmptyState icon={<GppGoodOutlined />} title="No Active Violations" description="Nothing to review for this user identity." />
          )}
        </ChartCard>

        <ChartCard
          title="Access Compared With Peers"
          icon={<Groups />}
          action={peer.views.length ? <CardLink label="Peer Analysis" onClick={() => setPeersOpen(true)} /> : undefined}
        >
          {accessClass.size ? (
            <DonutChart
              size={152}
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

      <section id="risk-sod" aria-label="SoD Policy Violation" className="scroll-mt-4">
        <h2 className="mb-3 text-body-strong text-text-primary">SoD Policy Violation</h2>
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

      <section id="risk-peers" aria-label="Extreme Outlier Access" className="scroll-mt-4">
        <h2 className="mb-3 text-body-strong text-text-primary">Extreme Outlier Access ({extreme.length})</h2>
        <DataTable
          layout="fixed"
          columns={extremeColumns}
          rows={extreme}
          paginated={extreme.length > 10}
          emptyTitle="No Extreme Outlier Access"
          emptyMessage="Every access item this user identity holds is shared by enough of its peers. Open Peer Analysis from the chart above for the full comparison."
        />
      </section>

      <Drawer
        open={peersOpen}
        onClose={() => setPeersOpen(false)}
        title="Peer Analysis"
        subtitle={`How rare each access item ${name} holds is within each peer group.`}
        icon={<Groups />}
        width={1040}
        disablePadding
      >
        {peersOpen && <PeerAccessMatrix identityId={identityId} />}
      </Drawer>
    </div>
  );
}

export default RiskAnalysisTab;
