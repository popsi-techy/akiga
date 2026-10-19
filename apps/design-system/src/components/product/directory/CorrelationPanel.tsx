'use client';

import * as React from 'react';
import AutoModeOutlined from '@mui/icons-material/AutoModeOutlined';
import Sync from '@mui/icons-material/Sync';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import LinkOffOutlined from '@mui/icons-material/LinkOffOutlined';
import Link from 'next/link';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import PersonOffOutlined from '@mui/icons-material/PersonOffOutlined';
import SmartToyOutlined from '@mui/icons-material/SmartToyOutlined';
import CircularProgress from '@mui/material/CircularProgress';
import {
  Button,
  ChipPicker,
  DataTable,
  IdentityCell,
  Input,
  Menu,
  SettingsRow,
  SettingsStack,
  StatTile,
  StatusChip,
  TableSelectDrawer,
  SegmentedControl,
  Tooltip,
  useToast,
  type Column,
  LastRunBar,
} from '@ds/components';
import { IdentityCorrelationDrawer } from '@/components/product/settings/IdentityCorrelationForm';
import { IDENTITY_STATUS } from './identityStatus';
import { RowLink } from './RowLink';
import {
  correlationStrategyLabel,
  correlationRuleFor,
  type CorrelationConfig,
} from '@/data/identity-correlation';
import {
  freshRun,
  getCorrelationRun,
  type CorrelationCandidate,
  type CorrelationRun,
  type MatchStatus,
} from '@/data/correlation-runs';
import { formatDateTime } from '@/lib/datetime';
import { listExternalIdentities, listUserIdentities } from '@/data/directory';


/**
 * Correlation — link the accounts a connector imported to the identities the platform
 * already holds, by rule. Sits beside Reconciliation in the application's rail.
 *
 * The rule is the one in System Settings (`@/data/identity-correlation`); this surface
 * shows it as one row — Add rule, then Edit rule — with creating, copying another app's
 * rule and editing all in the drawer. It runs the rule and works the result: the accounts a
 * run auto-linked, the ones a human has to confirm, and the ones nothing matched.
 */
/** Stable: the picker resets its selection whenever `selectedIds` changes identity. */
const NO_SELECTION: string[] = [];

/** A share as a whole percent — "95%" — or a dash when there is nothing to divide by. */
function pct(part: number, whole: number): string {
  return whole > 0 ? `${Math.round((part / whole) * 100)}%` : '—';
}

export function CorrelationPanel({
  applicationId,
  applicationName,
}: {
  applicationId: string;
  applicationName: string;
}) {
  const toast = useToast();
  const [rule, setRule] = React.useState<CorrelationConfig | null>(null);
  const [run, setRun] = React.useState<CorrelationRun | null>(null);
  const [candidates, setCandidates] = React.useState<CorrelationCandidate[]>([]);
  const [running, setRunning] = React.useState(false);
  const [tab, setTab] = React.useState<MatchStatus>('needs-review');
  const [query, setQuery] = React.useState('');
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  /** The rule the last run used — fixed at run time, so editing the rule later does not rewrite history. */
  const [runRule, setRunRule] = React.useState<{ id: string; name: string } | null>(null);
  const [linking, setLinking] = React.useState<CorrelationCandidate | null>(null);
  const identities = React.useMemo(
    () => (linking ? [...listUserIdentities(), ...listExternalIdentities()] : []),
    [linking],
  );

  // Stores are localStorage-backed, so read after mount to keep SSR and client agreeing.
  React.useEffect(() => {
    const current = correlationRuleFor(applicationId);
    setRule(current);
    const seed = getCorrelationRun(applicationId);
    setRunRule(seed && current ? { id: current.id, name: current.name } : null);
    setRun(seed?.run ?? null);
    setCandidates(seed?.candidates ?? []);
  }, [applicationId]);

  const reloadRule = () => setRule(correlationRuleFor(applicationId));

  const timer = React.useRef<ReturnType<typeof setTimeout>>();
  React.useEffect(() => () => clearTimeout(timer.current), []);
  const runCorrelation = () => {
    if (running || !rule) return;
    setRunning(true);
    timer.current = setTimeout(() => {
      const next = freshRun();
      setRun(next.run);
      setRunRule({ id: rule.id, name: rule.name });
      setCandidates(next.candidates);
      setRunning(false);
      toast.success('Correlation finished. Review the suggested matches below.');
    }, 1600);
  };

  // Row actions move a candidate between buckets and keep the run totals in step.
  const accept = (c: CorrelationCandidate) => {
    setCandidates((cs) => cs.map((x) => (x.id === c.id ? { ...x, status: 'linked', linkType: 'manual' } : x)));
    setRun((r) => (r ? { ...r, needsReview: Math.max(0, r.needsReview - 1), manuallyLinked: r.manuallyLinked + 1 } : r));
    toast.success(`Linked ${c.account} to ${c.identityName}.`);
  };
  const reject = (c: CorrelationCandidate) => {
    setCandidates((cs) =>
      cs.map((x) => (x.id === c.id ? { ...x, status: 'no-match', identityName: undefined, identityEmail: undefined, confidence: undefined, matchedBy: undefined } : x)),
    );
    setRun((r) => (r ? { ...r, needsReview: Math.max(0, r.needsReview - 1), noMatch: r.noMatch + 1 } : r));
    toast.info(`Dismissed the suggestion for ${c.account}.`);
  };
  const unlink = (c: CorrelationCandidate) => {
    setCandidates((cs) =>
      cs.map((x) => (x.id === c.id ? { ...x, status: 'no-match', identityName: undefined, identityEmail: undefined, confidence: undefined, matchedBy: undefined } : x)),
    );
    setRun((r) =>
      r
        ? {
            ...r,
            noMatch: r.noMatch + 1,
            autoLinked: c.linkType === 'auto' ? Math.max(0, r.autoLinked - 1) : r.autoLinked,
            manuallyLinked: c.linkType === 'manual' ? Math.max(0, r.manuallyLinked - 1) : r.manuallyLinked,
          }
        : r,
    );
    toast.info(`Unlinked ${c.account} and moved it to No match.`);
  };

  // Link an unmatched account to the identity a person picked.
  const linkTo = (c: CorrelationCandidate, identityId: string) => {
    const who = identities.find((i) => i.id === identityId);
    if (!who) return;
    setCandidates((cs) =>
      cs.map((x) =>
        x.id === c.id
          ? { ...x, status: 'linked', linkType: 'manual', identityName: who.name, identityEmail: who.email, resolution: undefined }
          : x,
      ),
    );
    setRun((r) => (r ? { ...r, noMatch: Math.max(0, r.noMatch - 1), manuallyLinked: r.manuallyLinked + 1 } : r));
    toast.success(`Linked ${c.account} to ${who.name}.`);
  };
  const resolve = (c: CorrelationCandidate, resolution: CorrelationCandidate['resolution']) => {
    setCandidates((cs) => cs.map((x) => (x.id === c.id ? { ...x, resolution } : x)));
    if (resolution === 'orphan') toast.success(`${c.account} marked as an orphan. It goes to the next access review for removal.`);
    else if (resolution === 'service') toast.success(`${c.account} marked as a service account. Correlation skips it from now on.`);
    else toast.info(`${c.account} is undecided again.`);
  };

  const linkedCount = run ? run.autoLinked + run.manuallyLinked : 0;
  const q = query.trim().toLowerCase();
  const rowsFor = (status: MatchStatus) =>
    candidates
      .filter((c) => c.status === status)
      .filter((c) => !q || `${c.account} ${c.identityName ?? ''}`.toLowerCase().includes(q));

  return (
    <div className="space-y-5">
      {/* Last run + run action — the DS bar Reconciliation's Last sync uses too. */}
      <LastRunBar
        label="Last run"
        time={run ? { iso: run.lastRunAt, text: formatDateTime(run.lastRunAt) } : undefined}
        status={run ? <StatusChip intent="success" label="Success" /> : undefined}
        emptyText={rule ? 'Never run' : 'No rule configured'}
        action={
          rule ? (
            // Primary, like Reconciliation's Sync now: running is the panel's one action.
            <Button
              size="xs"
              onClick={runCorrelation}
              startIcon={running ? <CircularProgress size={14} color="inherit" thickness={5} /> : <Sync sx={{ fontSize: 16 }} />}
            >
              {running ? 'Running…' : 'Run correlation'}
            </Button>
          ) : (
            <Tooltip title="Add a correlation rule first.">
              <span>
                <Button size="xs" disabled startIcon={<Sync sx={{ fontSize: 16 }} />}>
                  Run correlation
                </Button>
              </span>
            </Tooltip>
          )
        }
      />

      {/*
        The rule as one row: what it is, and one action. Creating, copying and editing all
        happen in the drawer, so the panel never carries a half-made choice.
      */}
      <SettingsStack>
        <SettingsRow
          surface="subtle"
          title="Correlation rule"
          // Always the description of the setting. Which rule is chosen is the control's job:
          // ChipPicker is Add until a rule exists, then its name in one capsule that edits it
          // (ADR-0021) — the name never stands in for the description.
          description={
            <>
              Decides how imported accounts are matched to identities.
              {/* Its own line under the description. Rules are shared across applications;
                  the full list lives in System Settings. */}
              <span className="mt-1 block">
                <Link
                  href="/iga/configurations/identity-correlation"
                  className="rounded-sm text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                >
                  Manage all rules in system settings
                </Link>
              </span>
            </>
          }
        >
          <ChipPicker
            items={rule ? [{ id: rule.id, name: rule.name }] : []}
            addLabel="Add rule"
            editLabel={rule ? `Correlation rule: ${rule.name}. Edit.` : 'Add correlation rule'}
            onClick={() => setDrawerOpen(true)}
          />
        </SettingsRow>
      </SettingsStack>

      {/* Results + matches — only once a run has produced them. */}
      {run && (
        <>
          <section aria-label="Results of last run">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h3 className="text-h5 text-text-primary">Results of last run</h3>
              {/* Which rule produced these numbers — its name opens the rule, where the
                  matchers it ran and their order are. */}
              {runRule && (
                <span className="flex min-w-0 items-center gap-1.5 text-caption text-text-secondary">
                  Rule used
                  <RowLink onClick={() => setDrawerOpen(true)}>
                    <span className="block max-w-[280px] truncate" title={runRule.name}>
                      {runRule.name}
                    </span>
                  </RowLink>
                </span>
              )}
            </div>
            {/* What the tabs below cannot say: the bucket counts are on the tabs, so these
                read the run as a whole — its size, how well it matched, and how much it
                did unattended. */}
            {/* Three across when each card gets 220px; otherwise they wrap instead of truncating. */}
            <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4">
              <StatTile
                label="Accounts processed"
                value={run.total.toLocaleString()}
                tone="neutral"
                icon={<GroupsOutlined />}
              />
              {/* What is left to do, rather than what went well: the share still waiting on a person. */}
              <StatTile
                label="Not linked"
                value={pct(run.needsReview + run.noMatch, run.total)}
                tone="warning"
                icon={<LinkOffOutlined />}
                info={{
                  title: 'Accounts not linked to an identity',
                  description: (
                    <>
                      The share of accounts processed that the last run could not link:{' '}
                      {run.needsReview.toLocaleString()} need review (a likely match to confirm) and{' '}
                      {run.noMatch.toLocaleString()} have no match. Resolve them in the tabs below.
                    </>
                  ),
                }}
              />
              <StatTile
                label="Linked automatically"
                // Out of all accounts processed, like the card beside it.
                value={pct(run.autoLinked, run.total)}
                tone="info"
                icon={<AutoModeOutlined />}
                info={{
                  title: 'Accounts linked by the rule',
                  description: `The share of accounts processed that the rule linked on its own — ${run.autoLinked.toLocaleString()} of ${run.total.toLocaleString()}. Accounts someone linked by hand are not counted.`,
                }}
              />
            </div>
          </section>

          <section aria-label="Matches" className="space-y-3">
            {/* A view switch inside the panel, so a SegmentedControl — the same control and
                size Reconciliation's Application resources / Sync history switch uses. */}
            <SegmentedControl
              size="lg"
              fullWidth
              segments="start"
              ariaLabel="Match state"
              value={tab}
              onChange={(v) => {
                setTab(v as MatchStatus);
                setQuery('');
              }}
              options={[
                { value: 'needs-review', label: 'Needs review', count: run.needsReview },
                { value: 'no-match', label: 'No match', count: run.noMatch },
                { value: 'linked', label: 'Linked', count: linkedCount },
              ]}
            />
            <div className="w-full sm:w-[280px]">
              <Input
                size="sm"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search account or identity e.g. priya.sharma"
                aria-label="Search account or identity"
                startAdornment={<SearchOutlined sx={{ fontSize: 18 }} className="text-icon-subtle" />}
              />
            </div>
            <DataTable<CorrelationCandidate>
              layout="fixed"
              columns={columnsFor(tab, { accept, reject, unlink, linkManually: setLinking, resolve })}
              rows={rowsFor(tab)}
              emptyTitle="Nothing here"
              emptyMessage={q ? 'No account matches that search.' : 'No accounts in this bucket.'}
            />
          </section>
        </>
      )}

      <TableSelectDrawer
        open={linking !== null}
        onClose={() => setLinking(null)}
        title="Link to identity"
        subtitle={linking ? `Choose who ${linking.account} belongs to.` : undefined}
        icon={<PersonAddAltOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
        nameHeader="Identity"
        descriptionHeader="Email"
        entity="identity"
        avatarKind="person"
        entityPlural="identities"
        selectionMode="single"
        showRisk={false}
        confirmLabel="Link"
        rows={identities.map((i) => ({ id: i.id, name: i.name, description: i.email }))}
        selectedIds={NO_SELECTION}
        onApply={(ids) => {
          if (linking && ids[0]) linkTo(linking, ids[0]);
          setLinking(null);
        }}
      />

      <IdentityCorrelationDrawer
        open={drawerOpen}
        configId={rule?.id ?? null}
        presetApplicationId={applicationId}
        offerExisting
        onClose={() => setDrawerOpen(false)}
        onSaved={reloadRule}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Columns per bucket
 * ------------------------------------------------------------------ */

type RowActions = {
  accept: (c: CorrelationCandidate) => void;
  reject: (c: CorrelationCandidate) => void;
  unlink: (c: CorrelationCandidate) => void;
  linkManually: (c: CorrelationCandidate) => void;
  resolve: (c: CorrelationCandidate, resolution: CorrelationCandidate['resolution']) => void;
};

const RESOLUTION_LABEL: Record<NonNullable<CorrelationCandidate['resolution']>, string> = {
  orphan: 'Orphan',
  service: 'Service account',
};

function AccountCell({ c }: { c: CorrelationCandidate }) {
  return (
    <div className="truncate text-body-sm-medium text-text-primary" title={c.account}>
      {c.account}
    </div>
  );
}

function ConfidenceCell({ c }: { c: CorrelationCandidate }) {
  if (c.confidence == null) return <span className="text-body-sm text-text-tertiary">—</span>;
  return <span className="tabular-nums text-body-sm text-text-primary">{c.confidence}%</span>;
}

function columnsFor(tab: MatchStatus, actions: RowActions): Column<CorrelationCandidate>[] {
  const account: Column<CorrelationCandidate> = {
    id: 'account',
    header: 'Account',
    wrap: true,
    value: (c) => c.account,
    render: (c) => <AccountCell c={c} />,
  };
  // The account's state in the application — a lifecycle status, so it gets its own column and chip.
  const accountStatus: Column<CorrelationCandidate> = {
    id: 'accountStatus',
    header: 'Account status',
    width: 124,
    value: (c) => c.accountStatus,
    render: (c) => {
      const st = IDENTITY_STATUS[c.accountStatus];
      return <StatusChip intent={st.intent} label={st.label} />;
    },
  };
  const matchedBy: Column<CorrelationCandidate> = {
    id: 'matchedBy',
    header: 'Matched by',
    width: 136,
    render: (c) => (c.matchedBy ? <span className="text-body-sm text-text-secondary">{correlationStrategyLabel(c.matchedBy)}</span> : <span className="text-body-sm text-text-tertiary">—</span>),
  };

  if (tab === 'needs-review') {
    return [
      account,
      accountStatus,
      {
        id: 'identity',
        header: 'Suggested identity',
        wrap: true,
        render: (c) => (c.identityName ? <IdentityCell name={c.identityName} email={c.identityEmail} /> : '—'),
      },
      { id: 'confidence', header: 'Confidence', width: 104, render: (c) => <ConfidenceCell c={c} /> },
      matchedBy,
      {
        id: 'actions',
        header: 'Actions',
        width: 200,
        align: 'right',
        wrap: true,
        render: (c) => (
          <span className="flex items-center justify-end gap-2">
            <Button variant="tertiary" size="sm" onClick={() => actions.reject(c)}>
              Reject
            </Button>
            <Button variant="secondary" size="sm" onClick={() => actions.accept(c)}>
              Accept match
            </Button>
          </span>
        ),
      },
    ];
  }

  if (tab === 'no-match') {
    return [
      account,
      accountStatus,
      {
        id: 'decision',
        header: 'Decision',
        width: 160,
        render: (c) =>
          c.resolution ? (
            <StatusChip intent="neutral" dot={false} label={RESOLUTION_LABEL[c.resolution]} />
          ) : (
            <span className="text-body-sm text-text-tertiary">Not decided</span>
          ),
      },
      {
        id: 'actions',
        header: 'Actions',
        width: 200,
        align: 'right',
        wrap: true,
        render: (c) =>
          c.resolution ? (
            <span className="flex items-center justify-end">
              <Button variant="tertiary" size="sm" onClick={() => actions.resolve(c, undefined)}>
                Undo
              </Button>
            </span>
          ) : (
            <span className="flex items-center justify-end gap-1">
              <Button variant="secondary" size="sm" startIcon={<PersonAddAltOutlined sx={{ fontSize: 16 }} />} onClick={() => actions.linkManually(c)}>
                Link manually
              </Button>
              <Menu
                ariaLabel={`More actions for ${c.account}`}
                items={[
                  {
                    label: 'Mark as orphan',
                    icon: <PersonOffOutlined sx={{ fontSize: 18 }} />,
                    onClick: () => actions.resolve(c, 'orphan'),
                  },
                  {
                    label: 'Mark as service account',
                    icon: <SmartToyOutlined sx={{ fontSize: 18 }} />,
                    onClick: () => actions.resolve(c, 'service'),
                  },
                ]}
              />
            </span>
          ),
      },
    ];
  }

  // linked
  return [
    account,
    accountStatus,
    {
      id: 'identity',
      header: 'Linked identity',
      wrap: true,
      render: (c) => (c.identityName ? <IdentityCell name={c.identityName} email={c.identityEmail} /> : '—'),
    },
    {
      id: 'confidence',
      header: 'Confidence',
      width: 120,
      render: (c) => (c.linkType === 'manual' ? <StatusChip intent="info" dot={false} label="Manual" /> : <ConfidenceCell c={c} />),
    },
    matchedBy,
    {
      id: 'actions',
      header: 'Actions',
      width: 110,
      align: 'right',
      wrap: true,
      render: (c) => (
        <span className="flex items-center justify-end">
          <Button variant="tertiary" size="sm" onClick={() => actions.unlink(c)}>
            Unlink
          </Button>
        </span>
      ),
    },
  ];
}

export default CorrelationPanel;
