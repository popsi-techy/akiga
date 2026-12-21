'use client';

import * as React from 'react';
import Link from 'next/link';
import CalculateOutlined from '@mui/icons-material/CalculateOutlined';
import GppBad from '@mui/icons-material/GppBad';
import GppGoodOutlined from '@mui/icons-material/GppGoodOutlined';
import GppMaybeOutlined from '@mui/icons-material/GppMaybeOutlined';
import Groups from '@mui/icons-material/Groups';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import HowToRegOutlined from '@mui/icons-material/HowToRegOutlined';
import PersonOffOutlined from '@mui/icons-material/PersonOffOutlined';
import Policy from '@mui/icons-material/Policy';
import PolicyOutlined from '@mui/icons-material/PolicyOutlined';
import Shield from '@mui/icons-material/Shield';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import Speed from '@mui/icons-material/Speed';
import WatchLater from '@mui/icons-material/WatchLater';
import { Avatar, Button, Card, CardLink, DataTable, DonutChart, Drawer, EmptyState, IconTile, Meter, TextAction, type Column } from '@ds/components';
import { getReview, listAllReviewRows, shownRules } from '@/data/sod';
import type { MyReviewRow } from '@/data/sod-types';
import { RISK_FACTORS, UNUSED_AFTER_DAYS, riskReader, type IdentityRisk, type RiskFactor, type RiskFactorId, type RiskReason } from '@/data/identity-risk';
import { ReviewerStatusPillV3 } from '@/components/product/sod/labels';
import { RuleCard, finalRuleStatus } from '@/components/product/sod/RuleCard';
import { AdoptionCell, TYPE_ICON, itemHref } from '@/components/product/peer/PeerAccessCompare';
import { PeerAccessMatrix } from '@/components/product/peer/PeerAccessMatrix';
import { DashboardEmpty, DashboardRow } from '@/components/product/dashboard/DashboardList';
import { RISK_TIER_LABEL, type RiskTier } from '@/lib/risk';
import { formatDate } from '@/lib/datetime';
import { ApplicationIcon } from './appResources';
import { RiskScoreChip } from './RiskScoreChip';

/** Items a card shows before its drawer. */
const CARD_ROWS = 3;

const TIER_MARK: Record<RiskTier, string> = {
  critical: 'var(--ds-color-status-danger-mark)',
  high: 'var(--ds-color-status-caution-mark)',
  medium: 'var(--ds-color-status-warning-mark)',
  low: 'var(--ds-color-status-info-mark)',
};

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What each factor found, in words. */
const FOUND: Record<RiskFactorId, (n: number) => string> = {
  sod: (n) => (n ? count(n, 'violation', 'violations') : 'No open violations'),
  access: (n) => (n ? `${count(n, 'item', 'items')} with a Critical or High risk score` : 'No high-risk access'),
  peer: (n) => (n ? `${count(n, 'item', 'items')} that few peers have` : 'Nothing unusual for their peers'),
  unused: (n) => (n ? `${count(n, 'account', 'accounts')} with no sign-in for ${UNUSED_AFTER_DAYS} days` : 'Every account is in use'),
};

const LEVELS: { tier: RiskTier; range: string; score: number }[] = [
  { tier: 'critical', range: '75 to 100', score: 75 },
  { tier: 'high', range: '50 to 74', score: 50 },
  { tier: 'medium', range: '25 to 49', score: 25 },
  { tier: 'low', range: '0 to 24', score: 0 },
];

/** The access item's mark: its type, or its application's logo for an account. */
function ReasonMark({ reason }: { reason: RiskReason }) {
  if (reason.applicationName) {
    return (
      <span className="grid h-8 w-8 shrink-0 place-items-center">
        <ApplicationIcon id={reason.applicationId} name={reason.applicationName} size={24} />
      </span>
    );
  }
  return <Avatar name={reason.name} size="sm" kind="entity" icon={TYPE_ICON[reason.context.split(' · ')[0]]} />;
}

/** A card that opens its drawer from anywhere on it. Its header link is the same action for the keyboard. */
function DrawerCard({ onOpen, children }: { onOpen?: () => void; children: React.ReactNode }) {
  return (
    <div className={`grid ${onOpen ? 'cursor-pointer' : ''}`} onClick={onOpen}>
      {children}
    </div>
  );
}

/** When an accepted risk runs out. Empty for a violation nobody has accepted. */
function acceptedUntil(v: MyReviewRow): string {
  const accepted = Object.values(getReview(v.id)?.acceptedRules ?? {});
  if (!accepted.length) return '';
  const ends = accepted
    .filter((a) => a.duration !== 'permanent')
    // `untilAt` is a local wall-clock stamp; without one the date is the acceptance plus its bucket.
    .map((a) => a.untilAt?.slice(0, 10) ?? new Date(Date.parse(a.at) + (a.duration as number) * 86_400_000).toISOString().slice(0, 10));
  return ends.length ? `Risk accepted until ${formatDate(ends.sort()[0])}` : 'Risk accepted permanently';
}

function SodDrawerBody({ email }: { email: string }) {
  const [showResolved, setShowResolved] = React.useState(false);
  const violations = React.useMemo(
    () =>
      listAllReviewRows()
        .filter((r) => r.userEmail.toLowerCase() === email.toLowerCase())
        // Most recent first.
        .sort((a, b) => b.detectedAt.localeCompare(a.detectedAt)),
    [email],
  );
  const active = violations.filter((v) => v.reviewerStatus !== 'completed');
  const resolved = violations.filter((v) => v.reviewerStatus === 'completed');
  const listed = showResolved ? [...active, ...resolved] : active;

  return (
    <div className="flex flex-col gap-8">
      {listed.length === 0 ? (
        <EmptyState icon={<GppGoodOutlined />} title="No Open Violations" description="No SoD policy finds an open conflict in this user identity's access." />
      ) : (
        listed.map((v) => {
          const until = acceptedUntil(v);
          const review = getReview(v.id);
          return (
            <section key={v.id} aria-label={v.policyNames.join(', ')}>
              <Link
                href={`/iga/sod-policy-violations/${v.id}`}
                // A new tab, so the identity being reviewed stays open behind it.
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${v.policyNames.join(', ')} (opens in a new tab)`}
                className="flex items-center gap-3 rounded-md pb-3 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle"
              >
                <IconTile icon={<GppMaybeOutlined />} tone={v.reviewerStatus === 'completed' ? 'neutral' : 'danger'} size="md" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body-medium text-text-primary">{v.policyNames.join(', ')}</span>
                  <span className="block truncate text-caption text-text-secondary">
                    {count(v.ruleCount, 'conflicting combination', 'conflicting combinations')} · Detected {formatDate(v.detectedAt)}
                    {until ? ` · ${until}` : ''}
                  </span>
                </span>
                <RiskScoreChip score={v.riskScore} />
                <ReviewerStatusPillV3 status={v.reviewerStatus} />
              </Link>
              <div className="space-y-2">
                {review && shownRules(review).map((rule) => <RuleCard key={rule.id} rule={rule} status={finalRuleStatus(review, rule)} acceptance={review.acceptedRules[rule.id]} />)}
              </div>
            </section>
          );
        })
      )}
      {resolved.length > 0 && (
        <div className="flex justify-center">
          <Button variant="tertiary" size="sm" onClick={() => setShowResolved((s) => !s)}>
            {showResolved ? 'Hide Resolved' : `Show Resolved (${resolved.length})`}
          </Button>
        </div>
      )}
    </div>
  );
}

const nameColumn: Column<RiskReason> = {
  id: 'name',
  header: 'Access',
  sortable: true,
  value: (r) => r.name,
  render: (r) => {
    const href = itemHref(r.id);
    return (
      <span className="flex min-w-0 items-center gap-2.5">
        <ReasonMark reason={r} />
        <span className="min-w-0">
          {href ? (
            <Link href={href} target="_blank" rel="noopener noreferrer" className="block truncate text-body-sm-medium text-text-primary hover:underline">
              {r.name}
            </Link>
          ) : (
            <span className="block truncate text-body-sm-medium text-text-primary">{r.name}</span>
          )}
          <span className="block truncate text-caption text-text-secondary">{r.context}</span>
        </span>
      </span>
    );
  },
};
const pointsColumn: Column<RiskReason> = {
  id: 'points',
  header: 'Points',
  sortable: true,
  width: 110,
  align: 'right',
  value: (r) => r.points,
  render: (r) => <span className="tabular-nums">+{r.points}</span>,
};
const accessColumns: Column<RiskReason>[] = [
  nameColumn,
  { id: 'risk', header: 'Risk Score', sortable: true, width: 160, value: (r) => r.risk ?? 0, render: (r) => <RiskScoreChip score={r.risk ?? 0} /> },
  pointsColumn,
];
const unusedColumns: Column<RiskReason>[] = [
  { ...nameColumn, header: 'Account' },
  { id: 'inactive', header: 'Last Sign-In', sortable: true, width: 160, value: (r) => r.inactiveDays ?? 0, render: (r) => `${r.inactiveDays} days ago` },
  pointsColumn,
];

/** How the score is worked out: the same rules the calculation reads. */
function ExplanationBody() {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-body text-text-secondary">
        Four factors add points, up to a maximum each. The points add up to a score from 0 to 100. The score updates as soon as access, a violation or a sign-in changes.
      </p>
      <Card title="What Adds Points" icon={<Speed />} padding="none">
        {RISK_FACTORS.map((f) => (
          <div key={f.id} className="border-b border-border-subtle py-3 last:border-0">
            <div className="flex items-center justify-between gap-3">
              <span className="text-body-medium text-text-primary">{f.label}</span>
              <span className="shrink-0 text-body-sm text-text-secondary">Up to {f.max}</span>
            </div>
            <p className="mt-1 text-body-sm text-text-secondary">{f.rule}</p>
          </div>
        ))}
      </Card>
      <Card title="Risk Levels" icon={<Shield />} padding="none">
        {LEVELS.map((l) => (
          <div key={l.tier} className="flex items-center justify-between gap-3 border-b border-border-subtle py-3 last:border-0">
            <RiskScoreChip score={l.score} showScore={false} />
            <span className="text-body-sm tabular-nums text-text-primary">{l.range}</span>
          </div>
        ))}
      </Card>
    </div>
  );
}

type DrawerId = RiskFactorId | 'explanation';

/**
 * Risk Analysis: the user identity's risk score, what adds to it, and one card per factor with its
 * worst items. Everything longer opens in a drawer, so the tab stays one screen (PDR-0012).
 */
export function RiskAnalysisTab({ identityId, email, name, disabled }: { identityId: string; email: string; name: string; disabled: boolean }) {
  // SoD decisions live in this browser, so the score is read after mount.
  const [risk, setRisk] = React.useState<IdentityRisk | null>(null);
  React.useEffect(() => setRisk(disabled ? null : riskReader()(identityId, email)), [identityId, email, disabled]);
  const [drawer, setDrawer] = React.useState<DrawerId | null>(null);
  const close = () => setDrawer(null);

  if (disabled) {
    return (
      <Card>
        <EmptyState icon={<PersonOffOutlined />} title="No Risk Score" description="This user identity is disabled and has no access to score." />
      </Card>
    );
  }
  if (!risk) return <div aria-busy="true" className="h-40 animate-pulse rounded-xl bg-subtle" />;

  const factor = (id: RiskFactorId) => risk.factors.find((f) => f.id === id) as RiskFactor;
  const access = factor('access');
  const peer = factor('peer');
  const unused = factor('unused');
  const sod = factor('sod');

  /** The header link of a factor card. SoD and peers have more to show even when nothing adds points. */
  const link = (f: RiskFactor, always = false) =>
    f.reasons.length ? (
      <CardLink label={f.label} count={f.reasons.length} onClick={() => setDrawer(f.id)} />
    ) : always ? (
      <CardLink label={f.label} onClick={() => setDrawer(f.id)} />
    ) : undefined;
  const open = (f: RiskFactor, always = false) => (f.reasons.length || always ? () => setDrawer(f.id) : undefined);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="grid lg:col-span-2">
        <Card
          title="Risk Score"
          icon={<Speed />}
          action={
            <TextAction icon={<CalculateOutlined />} onClick={() => setDrawer('explanation')}>
              How It Is Calculated
            </TextAction>
          }
        >
          <div className="grid items-center gap-6 md:grid-cols-[240px_minmax(0,1fr)]">
            <div className="flex flex-col items-center gap-3">
              <DonutChart
                size={152}
                legend={false}
                centerValue={risk.score}
                centerLabel="of 100"
                ariaLabel={`Risk score ${risk.score} of 100, ${RISK_TIER_LABEL[risk.tier]}`}
                segments={[
                  { label: 'Risk Score', value: risk.score, color: TIER_MARK[risk.tier] },
                  { label: 'Remaining', value: 100 - risk.score, color: 'var(--ds-color-border-subtle)' },
                ]}
              />
              <RiskScoreChip score={risk.score} showScore={false} />
            </div>
            <ul className="grid gap-5">
              {risk.factors.map((f) => (
                <li key={f.id}>
                  <div className="mb-2 flex items-baseline justify-between gap-3">
                    <span className="min-w-0">
                      <span className="text-body-medium text-text-primary">{f.label}</span>
                      <span className="ml-2 text-body-sm text-text-secondary">{FOUND[f.id](f.reasons.length)}</span>
                    </span>
                    <span className="shrink-0 text-body-sm tabular-nums text-text-secondary">
                      <span className="text-body-medium text-text-primary">{f.points}</span> of {f.max}
                    </span>
                  </div>
                  <Meter value={f.points} max={f.max} color={TIER_MARK[risk.tier]} ariaLabel={`${f.label}: ${f.points} of ${f.max} points`} />
                </li>
              ))}
            </ul>
          </div>
        </Card>
      </div>

      <DrawerCard onOpen={open(sod, true)}>
        <Card hoverElevate title={sod.label} icon={<GppBad />} action={link(sod, true)} padding="none">
          {sod.reasons.length === 0 && <DashboardEmpty icon={<GppGoodOutlined />} title="No Open Violations" description="No SoD policy finds an open conflict in this access." />}
          {sod.reasons.slice(0, CARD_ROWS).map((r) => (
            <DashboardRow key={r.id} leading={<IconTile icon={<GppMaybeOutlined />} tone="danger" size="md" />} title={r.name} subtitle={r.context} trailing={<RiskScoreChip score={r.risk ?? 0} />} />
          ))}
        </Card>
      </DrawerCard>

      <DrawerCard onOpen={open(access)}>
        <Card hoverElevate title={access.label} icon={<Policy />} action={link(access)} padding="none">
          {access.reasons.length === 0 && <DashboardEmpty icon={<ShieldOutlined />} title="No High-Risk Access" description="No entitlement or role here has a Critical or High risk score." />}
          {access.reasons.slice(0, CARD_ROWS).map((r) => (
            <DashboardRow key={r.id} leading={<ReasonMark reason={r} />} title={r.name} subtitle={r.context} trailing={<RiskScoreChip score={r.risk ?? 0} />} />
          ))}
        </Card>
      </DrawerCard>

      <DrawerCard onOpen={open(peer, true)}>
        <Card hoverElevate title={peer.label} icon={<Groups />} action={link(peer, true)} padding="none">
          {peer.reasons.length === 0 && <DashboardEmpty icon={<GroupsOutlined />} title="Nothing Unusual" description="Peers have the same access, or no peer group is large enough to compare." />}
          {peer.reasons.slice(0, CARD_ROWS).map((r) => (
            <DashboardRow
              key={r.id}
              leading={<ReasonMark reason={r} />}
              title={r.name}
              subtitle={r.context}
              trailing={<span className="block w-24">{r.peer && <AdoptionCell stat={r.peer} />}</span>}
            />
          ))}
        </Card>
      </DrawerCard>

      <DrawerCard onOpen={open(unused)}>
        <Card hoverElevate title={unused.label} icon={<WatchLater />} action={link(unused)} padding="none">
          {unused.reasons.length === 0 && <DashboardEmpty icon={<HowToRegOutlined />} title="No Unused Accounts" description={`Every account was signed in to in the last ${UNUSED_AFTER_DAYS} days.`} />}
          {unused.reasons.slice(0, CARD_ROWS).map((r) => (
            <DashboardRow key={r.id} leading={<ReasonMark reason={r} />} title={r.name} subtitle={r.context} trailing={`${r.inactiveDays} days ago`} />
          ))}
        </Card>
      </DrawerCard>

      <Drawer open={drawer === 'sod'} onClose={close} title="SoD Policy Violations" subtitle={`Access ${name} has that a policy says one person must not combine.`} icon={<GppBad />} width={720}>
        {drawer === 'sod' && <SodDrawerBody email={email} />}
      </Drawer>
      <Drawer open={drawer === 'access'} onClose={close} title="High-Risk Access" subtitle={`Entitlements and roles ${name} has with a Critical or High risk score.`} icon={<PolicyOutlined />} width={760}>
        {drawer === 'access' && <DataTable layout="fixed" columns={accessColumns} rows={access.reasons} paginated={access.reasons.length > 10} />}
      </Drawer>
      <Drawer open={drawer === 'peer'} onClose={close} title="Peer Analysis" subtitle={`How common each access item ${name} has is in each peer group.`} icon={<Groups />} width={1040} disablePadding>
        {drawer === 'peer' && <PeerAccessMatrix identityId={identityId} />}
      </Drawer>
      <Drawer open={drawer === 'unused'} onClose={close} title="Unused Accounts" subtitle={`Accounts ${name} has not signed in to for more than ${UNUSED_AFTER_DAYS} days.`} icon={<WatchLater />} width={720}>
        {drawer === 'unused' && <DataTable layout="fixed" columns={unusedColumns} rows={unused.reasons} paginated={unused.reasons.length > 10} />}
      </Drawer>
      <Drawer open={drawer === 'explanation'} onClose={close} title="How the Risk Score Is Calculated" icon={<CalculateOutlined />} width={560}>
        <ExplanationBody />
      </Drawer>
    </div>
  );
}

export default RiskAnalysisTab;
