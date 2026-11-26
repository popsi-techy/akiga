'use client';

import * as React from 'react';
import Link from 'next/link';
import GppMaybeOutlined from '@mui/icons-material/GppMaybeOutlined';
import GppGoodOutlined from '@mui/icons-material/GppGoodOutlined';
import GppBadOutlined from '@mui/icons-material/GppBadOutlined';
import CallSplitOutlined from '@mui/icons-material/CallSplitOutlined';
import TrendingUpOutlined from '@mui/icons-material/TrendingUpOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import BubbleChart from '@mui/icons-material/BubbleChart';
import DonutLarge from '@mui/icons-material/DonutLarge';
import ChevronRight from '@mui/icons-material/ChevronRight';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import { Card, DonutChart, EmptyState, IconTile, RadarChart, StatTile, type RadarAxis, type RadarSeries } from '@ds/components';
import { listAllReviewRows } from '@/data/sod';
import type { MyReviewRow } from '@/data/sod-types';
import {
  PEER_CLASS,
  PEER_CLASS_ORDER,
  accessOf,
  identityPeerStats,
  peerGroupMembers,
  peerGroupsOf,
  type AccessItem,
  type PeerClass,
} from '@/data/peer-groups';
import { ReviewerStatusPillV3, SeverityChip } from '@/components/product/sod/labels';
import { PeerAnalysisV2Tab } from '@/components/product/peer/PeerAnalysisV2';
import { formatDate } from '@/lib/datetime';

const VIOLATIONS_HREF = '/iga/sod-policy-violations';

/** The measures a person's access is drawn on: the four kinds of resource they can hold. */
const AXES: (RadarAxis & { of: (items: AccessItem[]) => number })[] = [
  { id: 'apps', label: 'Applications', of: (x) => x.filter((i) => i.type === 'Application').length },
  { id: 'ents', label: 'Entitlements', of: (x) => x.filter((i) => i.type === 'Entitlement').length },
  { id: 'tech', label: 'Technical Roles', of: (x) => x.filter((i) => i.type === 'Technical Role').length },
  { id: 'biz', label: 'Business Roles', of: (x) => x.filter((i) => i.type === 'Business Role').length },
];
/** Colour per series in fixed order: the person first, then their groups by priority. */
const SERIES_COLOURS = ['var(--ds-color-chart-series1)', 'var(--ds-color-chart-series2)', 'var(--ds-color-chart-series3)'];
const profile = (items: AccessItem[]) => Object.fromEntries(AXES.map((a) => [a.id, a.of(items)]));

/** The class colours, as the peer chips draw them. */
const CLASS_MARK: Record<PeerClass, string> = {
  extreme: 'var(--ds-color-status-danger-mark)',
  rare: 'var(--ds-color-status-caution-mark)',
  uncommon: 'var(--ds-color-status-warning-mark)',
  common: 'var(--ds-color-status-success-mark)',
};

/** Everything the charts read, from the person's peer groups. */
function usePeerInsight(identityId: string, name: string) {
  return React.useMemo(() => {
    const groups = peerGroupsOf(identityId);
    // Each item once, at its most worrying class across the groups.
    const worst = new Map<string, PeerClass>();
    for (const g of groups) {
      for (const st of identityPeerStats(identityId, g)) {
        const prev = worst.get(st.key);
        if (!prev || PEER_CLASS_ORDER.indexOf(st.peerClass) < PEER_CLASS_ORDER.indexOf(prev)) worst.set(st.key, st.peerClass);
      }
    }
    const classCounts = PEER_CLASS_ORDER.map((c) => ({ cls: c, n: [...worst.values()].filter((v) => v === c).length }));
    // The radar: the person against the typical other member of their top two groups.
    const drawn = groups.slice(0, 2);
    const series: RadarSeries[] = [
      ...drawn.map((g, i) => {
        const others = peerGroupMembers(g).filter((m) => m.id !== identityId);
        const each = others.map((m) => profile(accessOf(m.id)));
        const avg = Object.fromEntries(AXES.map((a) => [a.id, each.length ? each.reduce((t, p) => t + p[a.id], 0) / each.length : 0]));
        return { id: g.id, label: `${g.name} average`, color: SERIES_COLOURS[i + 1], values: avg };
      }),
      { id: 'me', label: name, color: SERIES_COLOURS[0], values: profile(accessOf(identityId)), emphasis: true },
    ];
    return { groups, classCounts, total: worst.size, series, drawn };
  }, [identityId, name]);
}

/**
 * Risk Analysis — the two ways a person's access can be risky, on one tab:
 *
 * 1. Four headline numbers, then two charts: the access's shape against the peers' (radar)
 *    and how common each item is among them (donut).
 * 2. **SoD Violations**: access combinations a policy forbids. Definite, so they lead the lists.
 * 3. **Peer Analysis**: access few people like them hold, per group (the Peer Analysis V2 cards).
 */
export function RiskAnalysisTab({ identityId, email, name }: { identityId: string; email: string; name: string }) {
  // The SoD store lives in this browser, so it is read after mount.
  const [violations, setViolations] = React.useState<MyReviewRow[] | null>(null);
  React.useEffect(() => {
    const mine = listAllReviewRows().filter((r) => r.userEmail.toLowerCase() === email.toLowerCase());
    // Open ones first, then the most recent.
    setViolations(
      mine.sort(
        (a, b) =>
          Number(a.reviewerStatus === 'completed') - Number(b.reviewerStatus === 'completed') ||
          b.detectedAt.localeCompare(a.detectedAt),
      ),
    );
  }, [email]);

  const insight = usePeerInsight(identityId, name);
  const open = (violations ?? []).filter((v) => v.reviewerStatus !== 'completed');
  const combinations = open.reduce((n, v) => n + v.ruleCount, 0);
  const unusual = insight.classCounts.filter((c) => c.cls === 'extreme' || c.cls === 'rare').reduce((n, c) => n + c.n, 0);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-5">
        {/* The headline numbers: two from SoD, two from the peer groups. */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile label="Open SoD Violations" value={open.length} tone={open.length ? 'danger' : 'success'} icon={<GppBadOutlined sx={{ fontSize: 22 }} />} />
          <StatTile
            label="Conflicting Combinations"
            value={combinations}
            tone={combinations ? 'warning' : 'success'}
            icon={<CallSplitOutlined sx={{ fontSize: 22 }} />}
          />
          <StatTile
            label="Rare or Outlier Access"
            value={`${unusual} of ${insight.total}`}
            tone={unusual ? 'warning' : 'success'}
            icon={<TrendingUpOutlined sx={{ fontSize: 22 }} />}
          />
          <StatTile label="Peer Groups" value={insight.groups.length} tone="brand" icon={<GroupsOutlined sx={{ fontSize: 22 }} />} />
        </div>

        {/* How the access compares: its shape against the peers', and how common each item is. */}
        {insight.groups.length > 0 ? (
          <div className="grid gap-5 lg:grid-cols-2">
            <Card title="Access Profile" icon={<BubbleChart />}>
              <div className="flex h-full items-center justify-center">
                <RadarChart
                  axes={AXES}
                  series={insight.series}
                  ariaLabel={`${name}, access compared with the average member of ${insight.drawn.map((g) => g.name).join(' and ')}`}
                />
              </div>
            </Card>
            <Card title="Access by Peer Classification" icon={<DonutLarge />}>
              <div className="flex h-full items-center justify-center">
                <DonutChart
                  segments={insight.classCounts.map((c) => ({ label: PEER_CLASS[c.cls].label, value: c.n, color: CLASS_MARK[c.cls] }))}
                  size={152}
                  thickness={14}
                  centerValue={insight.total}
                  centerLabel="resources"
                  ariaLabel={`${insight.total} resources: ${insight.classCounts.map((c) => `${c.n} ${PEER_CLASS[c.cls].label}`).join(', ')}`}
                />
              </div>
            </Card>
          </div>
        ) : null}
      </div>

      <section aria-label="SoD Violations">
        <h2 className="mb-3 text-body-strong text-text-primary">
          SoD Violations{violations ? ` (${violations.length})` : ''}
        </h2>
        {violations === null ? null : violations.length === 0 ? (
          <div className="rounded-lg border border-border bg-surface">
            <EmptyState
              icon={<GppGoodOutlined />}
              title="No SoD Violations"
              description="No segregation of duties policy finds a conflict in this user identity's access."
            />
          </div>
        ) : (
          <ul className="overflow-hidden rounded-lg border border-border bg-surface">
            {violations.map((v) => (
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
                      {v.ruleCount} conflicting {v.ruleCount === 1 ? 'combination' : 'combinations'} · Detected {formatDate(v.detectedAt)}
                    </span>
                  </span>
                  <SeverityChip severity={v.severity} score={v.riskScore} />
                  <span className="w-[112px] shrink-0">
                    <ReviewerStatusPillV3 status={v.reviewerStatus} />
                  </span>
                  <OpenInNewOutlined sx={{ fontSize: 16 }} className="shrink-0 text-icon" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Peer Analysis">
        <h2 className="mb-3 text-body-strong text-text-primary">Peer Analysis</h2>
        <PeerAnalysisV2Tab identityId={identityId} embedded />
      </section>
    </div>
  );
}

export default RiskAnalysisTab;
