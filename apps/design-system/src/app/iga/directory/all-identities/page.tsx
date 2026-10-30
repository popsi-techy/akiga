'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import ArrowForwardOutlined from '@mui/icons-material/ArrowForward';
import Groups from '@mui/icons-material/Groups';
import EventBusyOutlined from '@mui/icons-material/EventBusyOutlined';
import PersonOffOutlined from '@mui/icons-material/PersonOffOutlined';
import LinkOff from '@mui/icons-material/LinkOff';
import PolicyOutlined from '@mui/icons-material/PolicyOutlined';
import NoAccountsOutlined from '@mui/icons-material/NoAccountsOutlined';
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined';
import SupervisorAccount from '@mui/icons-material/SupervisorAccount';
import Policy from '@mui/icons-material/Policy';
import ReportProblem from '@mui/icons-material/ReportProblem';
import LinkOffOutlined from '@mui/icons-material/LinkOffOutlined';
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined';
import SmartToyOutlined from '@mui/icons-material/SmartToyOutlined';
import { Avatar, AvatarGroup, Card, CardLink, DonutChart, EmptyState, Meter } from '@ds/components';
import {
  ORPHANS,
  byKind,
  exceptions,
  managerCoverage,
  orphanAccountCount,
  orphanAccounts,
  sodByPopulation,
  unitLabel,
  type Exception,
} from '@/data/identity-insights';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';

/**
 * All Identities — the overview of who exists and what is wrong with it.
 *
 * ## The rule the whole page is built on
 *
 * **No number is a dead end.** Every tile, every queue row, every legend entry
 * carries the route that lists exactly those rows. The failure mode of most IGA
 * dashboards is a wall of figures with no verb: the reader learns there are four
 * orphan accounts and then has to go and rebuild that filter by hand on another
 * screen. A count that cannot be opened is decoration.
 *
 * ## Reading order: population, then exceptions
 *
 * The population comes first because it is the denominator — "4 orphans" means
 * nothing until you know whether the estate is 20 accounts or 20,000. Exceptions
 * come second because they are the only part anyone can act on today, and they are
 * given the most space and the last word for that reason. There is deliberately no
 * chart section under them: a distribution is for exploring, not for reacting, and
 * anything sitting below the queue competes with the one section that has a verb
 * in it.
 *
 * ## Exceptions are a queue, not a scoreboard
 *
 * Only non-zero findings are listed, ordered worst-first. A queue padded with
 * green zeroes teaches the reader to skim past it, and the day something appears
 * they will skim past that too.
 */
/**
 * One icon per finding, keyed by id.
 *
 * It lives here and not in `identity-insights` because it is presentation: the
 * data layer should not import a glyph. Each one states the *shape* of the
 * problem — a date that passed, a person switched off, a broken link, a rule, an
 * account that leads nowhere — so the row is placed before it is read.
 *
 * Outlined, not filled: at 20px in a tinted tile a filled glyph becomes a solid
 * orange blob, and six of them down the card read as a colour block. The outline
 * keeps the shape legible, which is the only reason the icon is here. (Card header
 * icons are the opposite case — 15px, where an outline disappears — which is what
 * `check:icons` enforces there and not here.)
 */
const FINDING_ICON: Record<string, React.ReactNode> = {
  'expired-external': <EventBusyOutlined />,
  'inactive-with-access': <PersonOffOutlined />,
  'open-sod': <PolicyOutlined />,
  'ownerless-agent': <SmartToyOutlined />,
  'no-account': <NoAccountsOutlined />,
};

/**
 * Severity is spoken but no longer drawn: the queue is ordered worst-first, so the
 * position carries it for a sighted reader, and a screen reader has no position to
 * read. Kept on the accessible name for exactly that reason.
 */
const SEVERITY_WORD: Record<Exception['tone'], string> = {
  danger: 'act now',
  caution: 'review',
  warning: 'watch',
  neutral: 'check',
};

export default function AllIdentitiesPage() {
  useSetBreadcrumbs([{ label: 'Identities' }, { label: 'All Identities' }]);
  const router = useRouter();

  // Everything here reads stores that live in this browser (manager overrides, the orphan
  // lifecycle, created identities), so it is computed after mount — never on the server, where
  // it would count differently and fail hydration.
  const [data, setData] = React.useState<ReturnType<typeof snapshot> | null>(null);
  React.useEffect(() => setData(snapshot()), []);
  if (!data) return null;
  const { findings, kinds, orphans, orphanTotal, managers, sod } = data;
  const kindTotal = kinds.reduce((n, k) => n + k.value, 0);
  const sodTotal = sod.reduce((n, s) => n + s.value, 0);
  const coverage = managers.total ? Math.round((managers.covered / managers.total) * 100) : 100;

  return (
    // No scroll container of its own: `<main>` in the IGA layout already scrolls.
    <div>
      {/* Why this page exists beside the main Dashboard: that one is the whole programme
          (certifications, requests, approvals); this one is the identity estate itself —
          every kind of identity, who answers for it, and what is wrong with it. */}
      <div className="mb-6">
        <h1 className="text-h2 text-text-primary">
          All Identities,{' '}
          <span className="font-normal text-text-secondary">
            Every identity type in one view, who is accountable, and what needs attention
          </span>
        </h1>
      </div>

      {/* ---- row 1: who exists, who answers for them, what nobody owns ---- */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="Identity Classification" icon={<Groups />}>
          <div className="flex h-full items-center justify-center">
            <DonutChart
              segments={kinds}
              size={152}
              thickness={14}
              centerValue={kindTotal}
              centerLabel="identities"
              ariaLabel={`${kindTotal} identities: ${kinds.map((s) => `${s.label} ${s.value}`).join(', ')}`}
            />
          </div>
        </Card>

        <Card title="Manager Coverage" icon={<SupervisorAccount />} action={<CardLink href={USERS_HREF} label="User Identities" />}>
          <div className="flex items-baseline gap-2">
            <span className="text-h1 text-text-primary">{coverage}%</span>
            <span className="text-body-sm text-text-secondary">
              {managers.covered} of {managers.total} active user identities
            </span>
          </div>
          <div className="mt-3">
            <Meter value={coverage} tone={coverage === 100 ? 'success' : coverage >= 90 ? 'warning' : 'danger'} size="sm" />
          </div>
          <dl className="mt-4 flex flex-col divide-y divide-border">
            <CoverageRow label="No Manager" hint="Requests and certifications have no approver." names={managers.missing.map((m) => m.name)} />
            <CoverageRow label="Manager Inactive" hint="The manager left but still has active reports." names={managers.departedManagers.map((m) => m.name)} />
          </dl>
        </Card>

        <Card
          title="Orphan Accounts"
          icon={<LinkOff />}
          padding="none"
          action={orphanTotal > 0 ? <CardLink href={ORPHANS} label="Orphan Accounts" count={orphanTotal} /> : undefined}
        >
          {orphans.length === 0 ? (
            <div className="py-8">
              <EmptyState icon={<LinkOffOutlined />} title="No Orphan Accounts" description="Every account found is linked to an identity." />
            </div>
          ) : (
            <ul>
              {orphans.map((a) => (
                <li key={a.id} className="border-b border-border last:border-b-0">
                  <Link
                    href={`/iga/directory/app-accounts/${a.id}`}
                    className="flex items-center gap-3 px-1 py-3 transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle"
                  >
                    <Avatar name={a.accountName} size="sm" kind="entity" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-body-sm-medium text-text-primary">{a.accountName}</span>
                      <span className="block truncate text-caption text-text-secondary">{a.applicationName}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* ---- row 2: SoD risk by identity type, and what needs attention ---- */}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card title="SoD Violations by Identity Type" icon={<Policy />} action={<CardLink href={SOD_HREF} label="SoD Resolution" />}>
          {sod.every((b) => b.value === 0) ? (
            <EmptyState icon={<PolicyOutlined />} title="No Open SoD Violations" description="No identity holds a conflicting pair of access." />
          ) : (
            // The same donut as Identity Classification, in the same population colours, so a
            // wedge here reads as the same group as the wedge in the card above.
            <div className="flex h-full items-center justify-center">
              <DonutChart
                segments={sod}
                size={152}
                thickness={14}
                centerValue={sodTotal}
                centerLabel="violations"
                ariaLabel={`${sodTotal} open SoD violations: ${sod.map((s) => `${s.label} ${s.value}`).join(', ')}`}
              />
            </div>
          )}
        </Card>

        {/* Beside the SoD donut rather than under the charts: what is wrong sits at the same
            level as who exists, so it is read in the first screen, not after a scroll. */}
        <Card title={`Needs Attention (${findings.length})`} icon={<ReportProblem />} padding="none">
          {findings.length === 0 ? (
            <div className="py-8">
              <EmptyState icon={<TaskAltOutlined />} title="Nothing Outstanding" description="No expired access, no agents without an owner, no open reviews." />
            </div>
          ) : (
            <div className="divide-y divide-border">
              {findings.map((f) => (
                <ExceptionRow key={f.id} finding={f} onOpen={() => router.push(f.href)} />
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

const USERS_HREF = '/iga/directory/user-identities';
const SOD_HREF = '/iga/reviewer/sod-resolution-v3';

function snapshot() {
  return {
    findings: exceptions(),
    kinds: byKind(),
    orphans: orphanAccounts(5),
    orphanTotal: orphanAccountCount(),
    managers: managerCoverage(),
    sod: sodByPopulation(),
  };
}

/** One coverage gap: its count, what it costs, and who is in it. */
function CoverageRow({ label, hint, names }: { label: string; hint: string; names: string[] }) {
  return (
    <div className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <dt className="text-body-sm-medium text-text-primary">
          {label} ({names.length})
        </dt>
        <dd className="mt-0.5 text-caption text-text-secondary">{hint}</dd>
      </div>
      {names.length > 0 && <AvatarGroup names={names} kind="person" size="sm" max={3} />}
    </div>
  );
}

/**
 * One outstanding finding.
 *
 * The count leads because it is what the reader is scanning for, and it is set in
 * the stat type so the column of numbers reads as a column. The sample names sit
 * under the label so the row is concrete before it is opened — "4 orphan accounts"
 * is a statistic, "4 orphan accounts, one of them on AWS" is a thing to do.
 */
/**
 * One outstanding finding.
 *
 * ## Three type levels, and what each is for
 *
 * The count leads at `stat` because it is what the reader scans for, and it sits
 * over its own noun — "4 accounts", not a bare 4 that gets read as identities.
 * The finding is `body-strong`, its consequence is `caption`. Nothing else gets a
 * level; the visual language allows three per region and a queue row that spends
 * a fourth on decoration has none left for the thing that matters.
 *
 * ## Severity is a dot, not a chip
 *
 * This row used to carry a coloured pill reading "Act now" / "Review" / "Watch".
 * Six of them stacked put six bordered colour blocks down the card, and the words
 * restated an order the list was already in. A 6px dot says the same thing in the
 * space of a bullet, keeps the colour budget to small marks on white, and leaves
 * the label as the loudest text on the row. The severity is still spoken — it is
 * on the button's accessible name, where the dot alone would say nothing.
 *
 * ## Faces, not a comma list
 *
 * The sample used to be a grey line of names that read as runoff. As avatars it
 * becomes the one part of the row you can recognise without reading, and the
 * shape says what kind of thing was found: people are round, accounts are square.
 */
function ExceptionRow({ finding, onOpen }: { finding: Exception; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${finding.count} ${unitLabel(finding)} — ${finding.label}. Severity ${SEVERITY_WORD[finding.tone]}.`}
      className="group flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle"
    >
      <Avatar icon={FINDING_ICON[finding.id] ?? <ReportProblemOutlined />} size="md" />

      <span className="min-w-0 flex-1">
        <span className="block truncate text-body-medium text-text-primary">{finding.label}</span>
        <span className="mt-1 block line-clamp-2 text-caption text-text-secondary">{finding.detail}</span>
      </span>

      {finding.sample.length > 0 && (
        <AvatarGroup names={finding.sample} kind={finding.id === 'ownerless-agent' ? 'entity' : 'person'} size="sm" max={3} />
      )}

      <ArrowForwardOutlined
        sx={{ fontSize: 18 }}
        className="shrink-0 text-icon transition-transform duration-150 group-hover:translate-x-0.5"
      />
    </button>
  );
}
