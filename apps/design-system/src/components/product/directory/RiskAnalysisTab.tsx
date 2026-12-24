'use client';

import * as React from 'react';
import Link from 'next/link';
import ArrowForward from '@mui/icons-material/ArrowForward';
import AssignmentLateOutlined from '@mui/icons-material/AssignmentLateOutlined';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import CalculateOutlined from '@mui/icons-material/CalculateOutlined';
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined';
import GppBad from '@mui/icons-material/GppBad';
import GppGoodOutlined from '@mui/icons-material/GppGoodOutlined';
import GppMaybeOutlined from '@mui/icons-material/GppMaybeOutlined';
import Groups from '@mui/icons-material/Groups';
import PersonOffOutlined from '@mui/icons-material/PersonOffOutlined';
import PolicyOutlined from '@mui/icons-material/PolicyOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import Speed from '@mui/icons-material/Speed';
import SyncProblemOutlined from '@mui/icons-material/SyncProblemOutlined';
import TrendingDown from '@mui/icons-material/TrendingDown';
import WatchLater from '@mui/icons-material/WatchLater';
import { Accordion, Avatar, Button, Card, CardLink, Checkbox, DataTable, DonutChart, Drawer, EmptyState, IconTile, Input, Meter, Modal, Section, Tabs, TextAction, type Column } from '@ds/components';
import { getReview, listAllReviewRows, shownRules } from '@/data/sod';
import type { MyReviewRow } from '@/data/sod-types';
import { useReturnToPage } from '@/lib/use-return-to-page';
import { RISK_CATEGORIES, RISK_EXAMPLES, RISK_FACTORS, RISK_FIX_EXAMPLES, RISK_STARTS, UNUSED_AFTER_DAYS, riskRank, riskReader, type IdentityRisk, type RiskFactor, type RiskCategoryId, type RiskFactorId, type RiskReason } from '@/data/identity-risk';
import { ReviewerStatusPillV3 } from '@/components/product/sod/labels';
import { RuleCard, finalRuleStatus } from '@/components/product/sod/RuleCard';
import { AdoptionCell, TYPE_ICON, itemHref } from '@/components/product/peer/PeerAccessCompare';
import { PeerAccessMatrix } from '@/components/product/peer/PeerAccessMatrix';
import { DashboardRow } from '@/components/product/dashboard/DashboardList';
import { RISK_TIER_LABEL, riskTier, type RiskTier } from '@/lib/risk';
import { formatDate, formatDateTime } from '@/lib/datetime';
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

/** What each factor found, short enough to sit beside the others on its category's line. */
const SHORT: Record<RiskFactorId, (n: number) => string> = {
  sod: (n) => count(n, 'SoD violation', 'SoD violations'),
  access: (n) => count(n, 'high-risk item', 'high-risk items'),
  peer: (n) => count(n, 'peer outlier', 'peer outliers'),
  unused: (n) => count(n, 'unused account', 'unused accounts'),
  oob: (n) => count(n, 'out-of-band grant', 'out-of-band grants'),
  reviews: (n) => count(n, 'overdue review', 'overdue reviews'),
  manager: () => 'No active manager',
};

/** A factor with no items to list says so in one line. */
const NOTHING: Record<RiskFactorId, (n: number) => string> = {
  sod: () => 'No open violations.',
  access: () => 'No access with a Critical or High risk score.',
  peer: () => 'Nothing unusual compared with peers.',
  unused: () => `Every account was used in the last ${UNUSED_AFTER_DAYS} days.`,
  oob: () => 'No access was granted outside the platform.',
  reviews: () => 'No reviews are overdue.',
  manager: (n) => (n ? 'Nobody is responsible for reviewing this access. Assign a manager from Overview.' : 'No manager is missing.'),
};

const CATEGORY_ICON: Record<RiskCategoryId, React.ReactNode> = {
  access: <PolicyOutlined />,
  activity: <SyncProblemOutlined />,
  governance: <FactCheckOutlined />,
  lifecycle: <BadgeOutlined />,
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

/** What the right side of an evidence row says: the measure that factor is about. */
function ReasonValue({ factor, reason }: { factor: RiskFactorId; reason: RiskReason }) {
  if (factor === 'peer') return <span className="block w-24">{reason.peer && <AdoptionCell stat={reason.peer} />}</span>;
  if (factor === 'unused') return <>{reason.inactiveDays} days ago</>;
  if (factor === 'reviews') return <>Due {formatDate(reason.dueAt)}</>;
  return <RiskScoreChip score={reason.risk ?? 0} />;
}

/** One factor inside its category: its points, its worst items, and the way to all of them. */
function FactorEvidence({ factor: f, onOpen }: { factor: RiskFactor; onOpen?: () => void }) {
  // SoD and peers have more to show even when nothing adds points: resolved violations, every peer group.
  const more = onOpen && (f.reasons.length > 0 || f.id === 'sod' || f.id === 'peer');
  const rows = f.id === 'manager' ? [] : f.reasons.slice(0, CARD_ROWS);
  return (
    <Section
      title={f.label}
      action={
        <span className="flex items-center gap-3 text-caption text-text-secondary">
          <span className="tabular-nums">
            {f.points} of {f.max} points
          </span>
          {more && <CardLink label={f.label} count={f.reasons.length || undefined} onClick={onOpen} />}
        </span>
      }
    >
      {rows.length ? (
        <div className="space-y-2">
          {rows.map((r) => (
            <DashboardRow
              card
              key={r.id}
              leading={f.id === 'sod' ? <span className="grid h-8 w-8 shrink-0 place-items-center"><IconTile icon={<GppMaybeOutlined />} tone="danger" size="sm" /></span> : <ReasonMark reason={r} />}
              title={r.name}
              subtitle={r.context}
              trailing={<ReasonValue factor={f.id} reason={r} />}
              onClick={onOpen}
            />
          ))}
        </div>
      ) : (
        <p className="text-body-sm text-text-secondary">{NOTHING[f.id](f.reasons.length)}</p>
      )}
    </Section>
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
  const returns = useReturnToPage();
  const [showResolved, setShowResolved] = React.useState(false);
  const violations = React.useMemo(
    () =>
      listAllReviewRows()
        .filter((r) => r.userEmail.toLowerCase() === email.toLowerCase())
        // Most recent first.
        .sort((a, b) => b.detectedAt.localeCompare(a.detectedAt)),
    [email, returns], // eslint-disable-line react-hooks/exhaustive-deps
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
const riskColumn: Column<RiskReason> = { id: 'risk', header: 'Risk Score', sortable: true, width: 160, value: (r) => r.risk ?? 0, render: (r) => <RiskScoreChip score={r.risk ?? 0} /> };
// No Points column: access adds points in steps, by how much there is of it, not item by item.
const accessColumns: Column<RiskReason>[] = [nameColumn, riskColumn];
const oobColumns: Column<RiskReason>[] = [
  nameColumn,
  { id: 'detected', header: 'Detected', sortable: true, width: 150, value: (r) => r.change?.detectedAt ?? '', render: (r) => formatDate(r.change?.detectedAt) },
  riskColumn,
  pointsColumn,
];
const reviewColumns: Column<RiskReason>[] = [
  { ...nameColumn, header: 'Access' },
  { id: 'due', header: 'Due Date', sortable: true, width: 150, value: (r) => r.dueAt ?? '', render: (r) => formatDate(r.dueAt) },
  pointsColumn,
];
const unusedColumns: Column<RiskReason>[] = [
  { ...nameColumn, header: 'Account' },
  { id: 'inactive', header: 'Last Sign-In', sortable: true, width: 160, value: (r) => r.inactiveDays ?? 0, render: (r) => `${r.inactiveDays} days ago` },
  { ...riskColumn, header: 'Highest Access Risk', width: 180 },
  pointsColumn,
];

/** A factor's full list in its drawer: search on top, then a table that fills the drawer. */
function ReasonTable({ columns, rows, example, label }: { columns: Column<RiskReason>[]; rows: RiskReason[]; example: string; label: string }) {
  const [query, setQuery] = React.useState('');
  const q = query.trim().toLowerCase();
  const shown = q ? rows.filter((r) => `${r.name} ${r.context}`.toLowerCase().includes(q)) : rows;
  return (
    <div className="flex h-full min-h-0 flex-1 flex-col gap-3 px-6 py-5">
      <div className="w-full shrink-0 sm:w-[320px]">
        <Input
          placeholder={`Search by name or app e.g. ${example}`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          aria-label={label}
        />
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        <DataTable<RiskReason> layout="fixed" fillHeight columns={columns} rows={shown} emptyTitle="No Matches" emptyMessage="Try a different name." />
      </div>
    </div>
  );
}

/** How the score is worked out: the same rules the calculation reads. */
/** One line of a boxed list: what it is, a note under it, and a figure on the right. */
function ExplainRow({ label, note, children }: { label: string; note?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-4 border-b border-border-subtle px-4 py-3 last:border-0">
      <span className="min-w-0">
        <span className="block text-body-medium text-text-primary">{label}</span>
        {note && <span className="mt-0.5 block text-body-sm text-text-secondary">{note}</span>}
      </span>
      {children != null && <span className="flex shrink-0 items-center gap-2 text-body-medium tabular-nums text-text-primary">{children}</span>}
    </li>
  );
}

const EXPLAIN_TABS = [
  { value: 'score', label: 'This Score' },
  { value: 'examples', label: 'Examples' },
  { value: 'rules', label: 'What Counts' },
];

/**
 * How the score is calculated, in three reads: this person's score line by line, made-up people to
 * compare with, then every rule. It shows what each thing added, never a formula, so it still holds
 * when the way the numbers are worked out changes.
 */
function ExplanationBody({ risk, name }: { risk: IdentityRisk; name: string }) {
  const [tab, setTab] = React.useState('score');
  const top = React.useRef<HTMLDivElement>(null);
  const open = (next: string) => {
    setTab(next);
    // Each tab is read from its start, not from where the last one was scrolled to.
    top.current?.scrollIntoView({ block: 'center' });
  };
  const added = risk.factors.filter((f) => f.points > 0);
  const clear = risk.factors.filter((f) => f.points === 0);
  const room = 100 - risk.start;
  return (
    <div className="flex flex-col gap-5">
      <div ref={top}>
        <Tabs items={EXPLAIN_TABS} value={tab} onChange={open} aria-label="How the risk score is calculated" />
      </div>

      {tab === 'score' && (
        <>
          <p className="text-body text-text-secondary">The most serious problems decide where a score starts. Everything found then adds to it.</p>
          <Section title={`${name}'s Score, Step by Step`} boxed>
            <ul>
              <ExplainRow label="Starts at" note={risk.startReasons.length ? risk.startReasons.join(' · ') : 'No serious problem'}>
                {risk.start}
              </ExplainRow>
              {added.map((f) => (
                <ExplainRow key={f.id} label={f.label} note={`${SHORT[f.id](f.reasons.length)} · ${f.points} of ${f.max} points`}>
                  +{f.adds}
                </ExplainRow>
              ))}
              <ExplainRow label="Risk Score">
                <RiskScoreChip score={risk.score} />
              </ExplainRow>
            </ul>
          </Section>
          {risk.start > 0 && added.length > 0 && (
            <Section title="Why Points Add Less Than Their Number">
              <p className="text-body-sm text-text-secondary">
                This score starts at {risk.start}, so only {room} is left before 100. Points are scaled to fit: every 10 points add {room / 10}. That is why a score never passes 100.
              </p>
            </Section>
          )}
          {clear.length > 0 && (
            <Section title="Checked, Added Nothing">
              <p className="text-body-sm text-text-secondary">{clear.map((f) => f.label).join(' · ')}</p>
            </Section>
          )}
          <Section title="Risk Levels" boxed>
            <ul>
              {LEVELS.map((l) => (
                <li key={l.tier} className="flex items-center justify-between gap-3 border-b border-border-subtle px-4 py-3 last:border-0">
                  <RiskScoreChip score={l.score} showScore={false} />
                  <span className="text-body-sm tabular-nums text-text-primary">{l.range}</span>
                </li>
              ))}
            </ul>
          </Section>
        </>
      )}

      {tab === 'examples' && (
        <>
          <p className="text-body text-text-secondary">Each example is a person with only these problems and nothing else.</p>
          {RISK_EXAMPLES.map((g) => (
            <Section key={g.title} title={g.title} description={g.note} boxed>
              <ul>
                {g.cases.map((c) => (
                  <ExplainRow key={c.who} label={c.who} note={`Starts at ${c.start}, ${c.score - c.start} added`}>
                    <RiskScoreChip score={c.score} />
                  </ExplainRow>
                ))}
              </ul>
            </Section>
          ))}
          <Section title="When Something Is Fixed" description="A score drops as soon as its cause is gone." boxed>
            <ul>
              {RISK_FIX_EXAMPLES.map((f) => (
                <ExplainRow key={f.action} label={f.action}>
                  <RiskScoreChip score={f.before} />
                  <ArrowForward className="!text-[16px] text-icon-subtle" aria-label="to" />
                  <RiskScoreChip score={f.after} />
                </ExplainRow>
              ))}
            </ul>
          </Section>
        </>
      )}

      {tab === 'rules' && (
        <>
          <Section title="Where a Score Starts" description="The first line that applies is used." boxed>
            <ul>
              {RISK_STARTS.map((s) => (
                <li key={s.start} className="flex gap-4 border-b border-border-subtle px-4 py-3 last:border-0">
                  <span className="w-6 shrink-0 text-body-medium tabular-nums text-text-primary">{s.start}</span>
                  <span className="text-body-sm text-text-secondary">
                    {s.when}.{s.more ? ` ${s.more}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          </Section>
          {RISK_CATEGORIES.map((c) => (
            <Section key={c.id} title={c.label} boxed>
              <ul>
                {RISK_FACTORS.filter((f) => f.category === c.id).map((f) => (
                  <li key={f.id} className="border-b border-border-subtle px-4 py-3 last:border-0">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-body-medium text-text-primary">{f.label}</span>
                      <span className="shrink-0 text-body-sm text-text-secondary">Up to {f.max} points</span>
                    </div>
                    <p className="mt-1 text-body-sm text-text-secondary">{f.rule}</p>
                    <p className="mt-2 text-body-sm text-text-primary">Example: {f.example}</p>
                  </li>
                ))}
              </ul>
            </Section>
          ))}
        </>
      )}
    </div>
  );
}

/**
 * Reduce Score: what brings the score down, and where it would go. Ticking an action only previews it;
 * View opens the place to do it.
 */
function ReduceScoreModal({ risk, onClose, onView }: { risk: IdentityRisk; onClose: () => void; onView: (factor: RiskFactorId) => void }) {
  const [picked, setPicked] = React.useState(() => new Set(risk.fixes.map((f) => f.id)));
  const after = risk.after(risk.fixes.filter((f) => picked.has(f.id)));
  const toggle = (id: string) =>
    setPicked((was) => {
      const next = new Set(was);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  return (
    <Modal
      open
      onClose={onClose}
      title="Reduce Risk Score"
      subtitle="Select actions to see where the score would go. Nothing changes until you complete them."
      icon={<TrendingDown />}
      width={600}
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="flex items-center justify-center gap-6 rounded-lg bg-subtle px-4 py-5" aria-live="polite" aria-atomic="true">
        <ScoreNow label="Now" score={risk.score} />
        <ArrowForward aria-hidden sx={{ fontSize: 20 }} className="text-icon" />
        <ScoreNow label="After" score={after} />
      </div>
      <ul className="mt-2">
        {risk.fixes.map((f) => (
          <li key={f.id} className="flex items-center gap-4 border-b border-border-subtle py-3 last:border-0">
            <div className="min-w-0 flex-1">
              <Checkbox
                checked={picked.has(f.id)}
                onChange={() => toggle(f.id)}
                label={
                  <span className="block">
                    <span className="block text-body-medium text-text-primary">{f.label}</span>
                    <span className="block text-caption text-text-secondary">
                      On its own: {risk.score} to {f.score}
                    </span>
                  </span>
                }
                ariaLabel={f.label}
              />
            </div>
            {f.factor !== 'manager' && (
              <Button variant="tertiary" size="sm" onClick={() => onView(f.factor)} aria-label={`View ${f.label}`}>
                View
              </Button>
            )}
          </li>
        ))}
      </ul>
    </Modal>
  );
}

/** One side of the before and after. */
function ScoreNow({ label, score }: { label: string; score: number }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-caption text-text-secondary">{label}</span>
      <span className="text-stat tabular-nums leading-8 text-text-primary">{score}</span>
      <RiskScoreChip score={score} showScore={false} />
    </div>
  );
}

type DrawerId = RiskFactorId | 'explanation';

/**
 * Risk Analysis, read in steps (PDR-0018): the score with its reasons and what to fix, then one line
 * per category, then a category's evidence opened in place, then the full lists in drawers.
 */
export function RiskAnalysisTab({ identityId, email, name, disabled }: { identityId: string; email: string; name: string; disabled: boolean }) {
  // Decisions live in this browser, so the score is read after mount, and again on every return to the page.
  const returns = useReturnToPage();
  const [risk, setRisk] = React.useState<IdentityRisk | null>(null);
  const [rank, setRank] = React.useState({ lower: 0, others: 0 });
  const [readAt, setReadAt] = React.useState('');
  React.useEffect(() => {
    if (disabled) return setRisk(null);
    const read = riskReader();
    const own = read(identityId, email);
    setRisk(own);
    setRank(riskRank(identityId, own.score, read));
    setReadAt(new Date().toISOString());
  }, [identityId, email, disabled, returns]);
  const [drawer, setDrawer] = React.useState<DrawerId | null>(null);
  const [reducing, setReducing] = React.useState(false);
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
  const oob = factor('oob');
  const lowest = risk.after(risk.fixes);
  const reviews = factor('reviews');

  return (
    <div className="flex flex-col gap-6">
      {/* First read: how risky, why, and how far it can come down. */}
      <Card
        title="Risk Score"
        icon={<Speed />}
        action={
          <TextAction icon={<CalculateOutlined />} onClick={() => setDrawer('explanation')}>
            How It Is Calculated
          </TextAction>
        }
      >
        <div className="flex flex-wrap items-center gap-x-8 gap-y-5 p-1">
          <DonutChart
            size={144}
            legend={false}
            centerValue={risk.score}
            centerLabel="of 100"
            ariaLabel={`Risk score ${risk.score} of 100, ${RISK_TIER_LABEL[risk.tier]}`}
            segments={[
              { label: 'Risk Score', value: risk.score, color: TIER_MARK[risk.tier] },
              { label: 'Remaining', value: 100 - risk.score, color: 'var(--ds-color-border-subtle)' },
            ]}
          />
          <div className="min-w-[180px] flex-1">
            <RiskScoreChip score={risk.score} showScore={false} />
            {risk.topReasons.length ? (
              <ul className="mt-3 grid gap-1">
                {risk.topReasons.map((t, i) => (
                  <li key={t} className={i === 0 ? 'text-body-medium text-text-primary' : 'text-body text-text-secondary'}>
                    {t}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-body text-text-secondary">Nothing adds to this score</p>
            )}
          </div>
          <div className="flex w-full flex-col items-start gap-3 border-t border-border-subtle pt-5 lg:w-auto lg:min-w-[220px] lg:flex-1 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            {risk.fixes.length > 0 && (
              <>
                <p className="text-body text-text-secondary">
                  {count(risk.fixes.length, 'action', 'actions')} can bring this down to{' '}
                  <span className="whitespace-nowrap text-body-strong text-text-primary">
                    {lowest}, {RISK_TIER_LABEL[riskTier(lowest)]}
                  </span>
                </p>
                <Button startIcon={<TrendingDown />} onClick={() => setReducing(true)}>
                  Reduce Score
                </Button>
              </>
            )}
            <p className="text-caption text-text-secondary">
              {rank.others > 0 && (
                <span className="block">
                  {rank.lower === rank.others ? `Highest of ${rank.others + 1} internal identities` : `Higher than ${rank.lower} of ${rank.others} other internal identities`}
                </span>
              )}
              <span className="block">Updated {formatDateTime(readAt)}</span>
            </p>
          </div>
        </div>
      </Card>

      {/* Second read: one line per category. Its evidence opens in place, the full lists in a drawer. */}
      <Section level="page" title="What Makes Up the Score">
        <div className="flex flex-col gap-2">
          {RISK_CATEGORIES.map((c) => {
            const own = risk.factors.filter((f) => f.category === c.id);
            const points = own.reduce((n, f) => n + f.points, 0);
            const max = own.reduce((n, f) => n + f.max, 0);
            const found = own.filter((f) => f.reasons.length);
            return (
              <Accordion
                key={c.id}
                title={c.label}
                icon={CATEGORY_ICON[c.id]}
                description={found.length ? found.map((f) => SHORT[f.id](f.reasons.length)).join(' · ') : 'Nothing found'}
                summary={
                  <>
                    <span className="hidden w-32 lg:block">
                      <Meter value={points} max={max} color={TIER_MARK[risk.tier]} ariaLabel={`${c.label}: ${points} of ${max} points`} />
                    </span>
                    <span className="w-24 text-right tabular-nums">
                      <span className="text-body-sm-strong text-text-primary">{points}</span> of {max} points
                    </span>
                  </>
                }
              >
                <div className="flex flex-col gap-6">
                  {own.map((f) => (
                    <FactorEvidence key={f.id} factor={f} onOpen={f.id === 'manager' ? undefined : () => setDrawer(f.id)} />
                  ))}
                </div>
              </Accordion>
            );
          })}
        </div>
      </Section>

      {reducing && risk.fixes.length > 0 && (
        <ReduceScoreModal
          risk={risk}
          onClose={() => setReducing(false)}
          onView={(f) => {
            setReducing(false);
            setDrawer(f);
          }}
        />
      )}

      <Drawer open={drawer === 'sod'} onClose={close} title="SoD Policy Violations" subtitle={`Access ${name} has that a policy says one person must not combine.`} icon={<GppBad />} width={720}>
        {drawer === 'sod' && <SodDrawerBody email={email} />}
      </Drawer>
      <Drawer open={drawer === 'access'} onClose={close} title="High-Risk Access" subtitle={`Entitlements and roles ${name} has with a Critical or High risk score.`} icon={<PolicyOutlined />} width={760} disablePadding>
        {drawer === 'access' && <ReasonTable columns={accessColumns} rows={access.reasons} example="AWS" label="Search high-risk access" />}
      </Drawer>
      <Drawer open={drawer === 'peer'} onClose={close} title="Peer Analysis" subtitle={`How common each access item ${name} has is in each peer group.`} icon={<Groups />} width={1040} disablePadding>
        {drawer === 'peer' && <PeerAccessMatrix identityId={identityId} />}
      </Drawer>
      <Drawer open={drawer === 'unused'} onClose={close} title="Unused Accounts" subtitle={`Accounts ${name} has not signed in to for more than ${UNUSED_AFTER_DAYS} days.`} icon={<WatchLater />} width={720} disablePadding>
        {drawer === 'unused' && <ReasonTable columns={unusedColumns} rows={unused.reasons} example="GitHub" label="Search unused accounts" />}
      </Drawer>
      <Drawer
        open={drawer === 'oob'}
        onClose={close}
        title="Out-of-Band Access"
        subtitle={`Entitlements ${name} was given directly in an application, not yet accepted or removed.`}
        icon={<SyncProblemOutlined />}
        width={760}
        disablePadding
        footer={
          <Button component={Link} href="/iga/out-of-band-changes">
            Go to Out-of-Band Changes
          </Button>
        }
      >
        {drawer === 'oob' && <ReasonTable columns={oobColumns} rows={oob.reasons} example="Jira" label="Search out-of-band access" />}
      </Drawer>
      <Drawer open={drawer === 'reviews'} onClose={close} title="Overdue Reviews" subtitle={`Access of ${name} past its review date with no decision.`} icon={<AssignmentLateOutlined />} width={720} disablePadding>
        {drawer === 'reviews' && <ReasonTable columns={reviewColumns} rows={reviews.reasons} example="Salesforce" label="Search overdue reviews" />}
      </Drawer>
      <Drawer open={drawer === 'explanation'} onClose={close} title="How the Risk Score Is Calculated" icon={<CalculateOutlined />} width={560}>
        <ExplanationBody risk={risk} name={name} />
      </Drawer>
    </div>
  );
}

export default RiskAnalysisTab;
