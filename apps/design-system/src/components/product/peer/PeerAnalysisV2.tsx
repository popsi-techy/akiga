'use client';

import * as React from 'react';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import { Card, EmptyState, RadarChart, type RadarAxis, type RadarSeries } from '@ds/components';
import { accessOf, peerGroupMembers, peerGroupsOf, type AccessItem } from '@/data/peer-groups';
import { PeerAnalysisTab } from './PeerAnalysis';

/** The measures a person's access is drawn on: what they hold, by kind, and how risky it is. */
const AXES: (RadarAxis & { of: (items: AccessItem[]) => number })[] = [
  { id: 'apps', label: 'Applications', of: (x) => x.filter((i) => i.type === 'Application').length },
  { id: 'ents', label: 'Entitlements', of: (x) => x.filter((i) => i.type === 'Entitlement').length },
  { id: 'tech', label: 'Technical Roles', of: (x) => x.filter((i) => i.type === 'Technical Role').length },
  { id: 'biz', label: 'Business Roles', of: (x) => x.filter((i) => i.type === 'Business Role').length },
  { id: 'priv', label: 'Privileged Access', of: (x) => x.filter((i) => (i.risk ?? 0) >= 70).length },
  {
    id: 'risk',
    label: 'Average Risk',
    format: (v) => String(Math.round(v)),
    of: (x) => {
      const scored = x.filter((i) => i.risk !== undefined);
      return scored.length ? scored.reduce((sum, i) => sum + (i.risk ?? 0), 0) / scored.length : 0;
    },
  },
];

/** Colour per series in fixed order: the person first, then their groups by priority. */
const SERIES_COLOURS = ['var(--ds-color-chart-series1)', 'var(--ds-color-chart-series2)', 'var(--ds-color-chart-series3)'];
/** Groups drawn beside the person; more than two turns the radar into a tangle. */
const GROUPS_DRAWN = 2;

const profile = (items: AccessItem[]) => Object.fromEntries(AXES.map((a) => [a.id, a.of(items)]));

/**
 * Peer Analysis V2 — the person's access as a shape, against the shape of a typical member of
 * each of their peer groups (the average of the *other* members). Where the person's outline
 * reaches past the peers', they hold more of that kind of access than people like them.
 * Beside it, the measures in words, largest gap first; below, the V1 groups table for detail.
 */
export function PeerAnalysisV2Tab({ identityId, name }: { identityId: string; name: string }) {
  const firstName = name.trim().split(/\s+/)[0] || name;
  const groups = React.useMemo(() => peerGroupsOf(identityId).slice(0, GROUPS_DRAWN), [identityId]);

  const { series, rows } = React.useMemo(() => {
    const mine = profile(accessOf(identityId));
    const peers = groups.map((g) => {
      const others = peerGroupMembers(g).filter((m) => m.id !== identityId);
      const each = others.map((m) => profile(accessOf(m.id)));
      const avg = Object.fromEntries(
        AXES.map((a) => [a.id, each.length ? each.reduce((s, p) => s + p[a.id], 0) / each.length : 0]),
      );
      return { group: g, avg };
    });
    const series: RadarSeries[] = [
      ...peers.map((p, i) => ({ id: p.group.id, label: `${p.group.name} average`, color: SERIES_COLOURS[i + 1], values: p.avg })),
      { id: 'me', label: name, color: SERIES_COLOURS[0], values: mine, emphasis: true },
    ];
    // Each measure against the closest-matching group's average, largest gap first.
    const rows = AXES.map((a) => {
      const base = peers[0]?.avg[a.id] ?? 0;
      const ratio = base > 0 ? mine[a.id] / base : mine[a.id] > 0 ? Infinity : 1;
      return { axis: a, mine: mine[a.id], peers: peers.map((p) => p.avg[a.id]), ratio };
    }).sort((x, y) => y.ratio - x.ratio);
    return { series, rows };
  }, [identityId, groups, name]);

  if (!groups.length) {
    return (
      <div className="rounded-lg border border-border bg-surface">
        <EmptyState
          icon={<GroupsOutlined />}
          title="Not in Any Peer Group"
          description="No active peer group's criteria match this user identity's department, location, job title or employee type."
        />
      </div>
    );
  }

  // Measure, the person, one column per group, then the gap.
  const cols = `minmax(112px,1fr) repeat(${groups.length + 1}, 48px) 56px`;
  const fmt = (a: RadarAxis, v: number) => (a.format ? a.format(v) : String(Math.round(v * 10) / 10));
  const gap = (ratio: number) =>
    ratio === Infinity ? 'Only here' : ratio >= 1.05 ? `${ratio.toFixed(1)}×` : ratio <= 0.95 ? `${ratio.toFixed(1)}×` : 'Same';

  return (
    <div className="ds-scroll flex h-full min-h-0 flex-col gap-5 overflow-y-auto">
      <div className="grid shrink-0 gap-5 lg:grid-cols-[auto_minmax(0,1fr)]">
        <Card title="Access Profile" padding="none">
          <div className="px-5 pb-5 pt-2">
            <RadarChart axes={AXES} series={series} ariaLabel={`${name}'s access compared with the average member of each peer group`} />
          </div>
        </Card>

        <Card title="Compared With Peers" padding="none">
          <div className="px-5 pb-4">
            <p className="pb-3 pt-1 text-body-sm text-text-secondary">
              {firstName}&apos;s access by measure, against the average of the other members of{' '}
              {groups.map((g) => g.name).join(' and ')}. Largest difference first.
            </p>
            <div className="grid items-center gap-x-3 border-b border-border-subtle pb-2 text-overline uppercase text-text-tertiary" style={{ gridTemplateColumns: cols }}>
              <span>Measure</span>
              {/* Columns keyed by the radar's own colours, so the table reads as the chart's legend. */}
              {[...series.filter((x) => x.emphasis), ...series.filter((x) => !x.emphasis)].map((sr) => (
                <span key={sr.id} className="flex justify-end" title={sr.label}>
                  <span aria-label={sr.label} className="h-2.5 w-2.5 rounded-full" style={{ background: sr.color }} />
                </span>
              ))}
              <span className="text-right">Gap</span>
            </div>
            <ul className="divide-y divide-border-subtle">
              {rows.map((r) => (
                <li
                  key={r.axis.id}
                  className="grid items-center gap-x-3 py-2.5 text-body-sm"
                  style={{ gridTemplateColumns: cols }}
                >
                  <span className="truncate text-text-secondary">{r.axis.label}</span>
                  <span className="text-right tabular-nums text-text-primary">{fmt(r.axis, r.mine)}</span>
                  {r.peers.map((v, i) => (
                    <span key={i} className="text-right tabular-nums text-text-secondary">
                      {fmt(r.axis, v)}
                    </span>
                  ))}
                  <span
                    className={[
                      'text-right tabular-nums',
                      r.ratio >= 1.5 ? 'text-body-sm-strong text-text-primary' : 'text-text-tertiary',
                    ].join(' ')}
                  >
                    {gap(r.ratio)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      </div>

      <div className="min-h-[420px] flex-1">
        <PeerAnalysisTab identityId={identityId} />
      </div>
    </div>
  );
}
