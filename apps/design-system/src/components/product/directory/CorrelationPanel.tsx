'use client';

import * as React from 'react';
import Link from 'next/link';
import WatchLater from '@mui/icons-material/WatchLater';
import Sync from '@mui/icons-material/Sync';
import AddOutlined from '@mui/icons-material/AddOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import RateReviewOutlined from '@mui/icons-material/RateReviewOutlined';
import HelpOutlineOutlined from '@mui/icons-material/HelpOutlineOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import CircularProgress from '@mui/material/CircularProgress';
import {
  Button,
  Card,
  DataTable,
  IdentityCell,
  Input,
  RadioCardGroup,
  Select,
  SettingsRow,
  StatTile,
  StatusChip,
  Tabs,
  Tooltip,
  useToast,
  type Column,
} from '@ds/components';
import { IdentityCorrelationDrawer } from '@/components/product/settings/IdentityCorrelationForm';
import {
  correlationModeLabel,
  correlationStrategyLabel,
  createCorrelationConfig,
  listCorrelationConfigs,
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

const SETTINGS_HREF = '/iga/configurations/identity-correlation';

const strategiesLine = (c: CorrelationConfig) =>
  c.strategies
    .filter((s) => s.enabled)
    .sort((a, b) => a.priority - b.priority)
    .map((s) => correlationStrategyLabel(s.kind))
    .join(' → ');

/**
 * Correlation — link the accounts a connector imported to the identities the platform
 * already holds, by rule. Sits beside Reconciliation in the application's rail.
 *
 * The rule is the one in System Settings (`@/data/identity-correlation`); this surface
 * binds/creates one for the application, runs it, and works the result: the accounts a
 * run auto-linked, the ones a human has to confirm, and the ones nothing matched.
 */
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

  // Stores are localStorage-backed, so read after mount to keep SSR and client agreeing.
  React.useEffect(() => {
    setRule(listCorrelationConfigs().find((c) => c.applicationId === applicationId) ?? null);
    const seed = getCorrelationRun(applicationId);
    setRun(seed?.run ?? null);
    setCandidates(seed?.candidates ?? []);
  }, [applicationId]);

  const reloadRule = () =>
    setRule(listCorrelationConfigs().find((c) => c.applicationId === applicationId) ?? null);

  const timer = React.useRef<ReturnType<typeof setTimeout>>();
  React.useEffect(() => () => clearTimeout(timer.current), []);
  const runCorrelation = () => {
    if (running || !rule) return;
    setRunning(true);
    timer.current = setTimeout(() => {
      const next = freshRun();
      setRun(next.run);
      setCandidates(next.candidates);
      setRunning(false);
      toast.success('Correlation finished. Review the suggested matches below.');
    }, 1600);
  };

  const applyExisting = (configId: string) => {
    const template = listCorrelationConfigs().find((c) => c.id === configId);
    if (!template) return;
    createCorrelationConfig({
      applicationId,
      matchingMode: template.matchingMode,
      confidenceThreshold: template.confidenceThreshold,
      strategies: template.strategies,
      autoLink: template.autoLink,
      manualOverride: template.manualOverride,
      autoCreate: template.autoCreate,
    });
    reloadRule();
    toast.success('Correlation rule applied to this application.');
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
    toast.info(`Unlinked ${c.account}.`);
  };

  const existingOptions = listCorrelationConfigs().map((c) => ({
    value: c.id,
    label: `${correlationModeLabel(c.matchingMode)} · ${strategiesLine(c)} · ≥ ${c.confidenceThreshold}%`,
  }));

  const linkedCount = run ? run.autoLinked + run.manuallyLinked : 0;
  const q = query.trim().toLowerCase();
  const rowsFor = (status: MatchStatus) =>
    candidates
      .filter((c) => c.status === status)
      .filter((c) => !q || `${c.account} ${c.identityName ?? ''}`.toLowerCase().includes(q));

  const manageLink = (
    <Link
      href={SETTINGS_HREF}
      className="inline-flex items-center gap-1 text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
    >
      Manage in System Settings
      <OpenInNewOutlined sx={{ fontSize: 14 }} aria-hidden />
    </Link>
  );

  return (
    <div className="space-y-5">
      {/* Last run + run action — the same band shape Reconciliation uses. */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-xl border border-border bg-surface px-4 py-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1" role="status">
          <span className="flex shrink-0 items-center gap-2">
            <WatchLater sx={{ fontSize: 18 }} className="text-icon" aria-hidden />
            <span className="text-caption-medium text-text-secondary">Last run</span>
          </span>
          {run ? (
            <>
              <time dateTime={run.lastRunAt} className="text-body-sm-strong tabular-nums text-text-primary">
                {formatDateTime(run.lastRunAt)}
              </time>
              <StatusChip intent="success" label="Success" />
            </>
          ) : (
            <span className="text-body-sm text-text-secondary">{rule ? 'Never run' : 'No rule configured'}</span>
          )}
        </div>
        {rule ? (
          <Button
            variant="secondary"
            onClick={runCorrelation}
            startIcon={running ? <CircularProgress size={16} color="inherit" thickness={5} /> : <Sync sx={{ fontSize: 18 }} />}
          >
            {running ? 'Running…' : 'Run correlation'}
          </Button>
        ) : (
          <Tooltip title="Create a correlation rule first.">
            <span>
              <Button variant="secondary" disabled startIcon={<Sync sx={{ fontSize: 18 }} />}>
                Run correlation
              </Button>
            </span>
          </Tooltip>
        )}
      </div>

      {/* Rule — bound summary, or a create/reuse choice when none exists. */}
      {rule ? (
        <Card
          title="Correlation rule"
          action={
            <div className="flex items-center gap-3">
              {manageLink}
              <Button variant="secondary" size="sm" startIcon={<EditOutlined sx={{ fontSize: 16 }} />} onClick={() => setDrawerOpen(true)}>
                Edit rule
              </Button>
            </div>
          }
        >
          <div className="divide-y divide-border">
            <SettingsRow title="Matching mode">
              <span className="text-body-sm text-text-primary">{correlationModeLabel(rule.matchingMode)} strategy</span>
            </SettingsRow>
            <SettingsRow title="Confidence threshold">
              <span className="tabular-nums text-body-sm text-text-primary">≥ {rule.confidenceThreshold}%</span>
            </SettingsRow>
            <SettingsRow title="Auto-link" description="Link matches above the threshold without review.">
              <StatusChip intent={rule.autoLink ? 'success' : 'neutral'} label={rule.autoLink ? 'Enabled' : 'Disabled'} />
            </SettingsRow>
            <SettingsRow title="Matches on" description="Attributes compared, in priority order.">
              <span className="text-body-sm text-text-primary">{strategiesLine(rule) || 'No matchers'}</span>
            </SettingsRow>
          </div>
        </Card>
      ) : (
        <EmptyRule
          existingOptions={existingOptions}
          manageLink={manageLink}
          onCreate={() => setDrawerOpen(true)}
          onApplyExisting={applyExisting}
        />
      )}

      {/* Results + matches — only once a run has produced them. */}
      {run && (
        <>
          <section aria-label="Results of last run">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h3 className="text-h5 text-text-primary">Results of last run</h3>
              <span className="text-caption text-text-secondary">
                Matched by{' '}
                {run.matchedBy.map((m, i) => (
                  <span key={m.kind}>
                    {i > 0 && ' · '}
                    <span className="text-text-primary">{correlationStrategyLabel(m.kind)} {m.count.toLocaleString()}</span>
                  </span>
                ))}
              </span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              <StatTile label="Total accounts" value={run.total.toLocaleString()} tone="neutral" icon={<GroupsOutlined />} />
              <StatTile label="Auto-linked" value={run.autoLinked.toLocaleString()} tone="success" icon={<LinkOutlined />} />
              <StatTile label="Manually linked" value={run.manuallyLinked.toLocaleString()} tone="info" icon={<PersonAddAltOutlined />} />
              <StatTile label="Needs review" value={run.needsReview.toLocaleString()} tone="warning" icon={<RateReviewOutlined />} />
              <StatTile label="No match" value={run.noMatch.toLocaleString()} tone="danger" icon={<HelpOutlineOutlined />} />
            </div>
          </section>

          <section aria-label="Matches" className="space-y-3">
            <Tabs
              aria-label="Match state"
              value={tab}
              onChange={(v) => setTab(v as MatchStatus)}
              items={[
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
                placeholder="Search account or identity"
                aria-label="Search account or identity"
                startAdornment={<SearchOutlined sx={{ fontSize: 18 }} className="text-icon-subtle" />}
              />
            </div>
            <DataTable<CorrelationCandidate>
              layout="fixed"
              columns={columnsFor(tab, { accept, reject, unlink, linkManually: (c) => toast.info(`Manual linking for ${c.account} isn’t available in this prototype yet.`) })}
              rows={rowsFor(tab)}
              emptyTitle="Nothing here"
              emptyMessage={q ? 'No account matches that search.' : 'No accounts in this bucket.'}
            />
          </section>
        </>
      )}

      <IdentityCorrelationDrawer
        open={drawerOpen}
        configId={rule?.id ?? null}
        presetApplicationId={applicationId}
        onClose={() => setDrawerOpen(false)}
        onSaved={reloadRule}
      />
    </div>
  );
}

function EmptyRule({
  existingOptions,
  manageLink,
  onCreate,
  onApplyExisting,
}: {
  existingOptions: { value: string; label: string }[];
  manageLink: React.ReactNode;
  onCreate: () => void;
  onApplyExisting: (id: string) => void;
}) {
  const [mode, setMode] = React.useState<'new' | 'existing'>('new');
  const [pick, setPick] = React.useState('');
  return (
    <Card title="Correlation rule" action={manageLink}>
      <div className="space-y-4">
        <RadioCardGroup
          appearance="outlined"
          columns={2}
          ariaLabel="Rule source"
          value={mode}
          onChange={(v) => setMode(v as 'new' | 'existing')}
          options={[
            { value: 'new', label: 'Create a new rule', description: 'Build a rule for this app. It is saved to System Settings.', icon: <AddOutlined /> },
            {
              value: 'existing',
              label: 'Use an existing rule',
              description: 'Copy a rule already created in System Settings.',
              icon: <TuneOutlined />,
              disabled: existingOptions.length === 0,
            },
          ]}
        />
        {mode === 'new' ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-subtle px-4 py-3">
            <p className="text-body-sm text-text-secondary">No rule created for this app yet.</p>
            <Button startIcon={<AddOutlined sx={{ fontSize: 18 }} />} onClick={onCreate}>
              Create rule
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-0 flex-1">
              <Select label="Existing rule" placeholder="Choose a rule to copy" options={existingOptions} value={pick} onChange={setPick} />
            </div>
            <Button disabled={!pick} onClick={() => onApplyExisting(pick)}>
              Apply to this app
            </Button>
          </div>
        )}
      </div>
    </Card>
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
};

function AccountCell({ c }: { c: CorrelationCandidate }) {
  return (
    <div className="min-w-0">
      <div className="truncate text-body-sm-medium text-text-primary" title={c.account}>
        {c.account}
      </div>
      <div className="text-caption text-text-secondary">{c.accountStatus === 'suspended' ? 'Suspended' : 'Active'}</div>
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
  const matchedBy: Column<CorrelationCandidate> = {
    id: 'matchedBy',
    header: 'Matched by',
    width: 150,
    render: (c) => (c.matchedBy ? <span className="text-body-sm text-text-secondary">{correlationStrategyLabel(c.matchedBy)}</span> : <span className="text-body-sm text-text-tertiary">—</span>),
  };

  if (tab === 'needs-review') {
    return [
      account,
      {
        id: 'identity',
        header: 'Suggested identity',
        wrap: true,
        render: (c) => (c.identityName ? <IdentityCell name={c.identityName} email={c.identityEmail} /> : '—'),
      },
      { id: 'confidence', header: 'Confidence', width: 120, render: (c) => <ConfidenceCell c={c} /> },
      matchedBy,
      {
        id: 'actions',
        header: '',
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
      {
        id: 'actions',
        header: '',
        width: 150,
        align: 'right',
        wrap: true,
        render: (c) => (
          <span className="flex items-center justify-end">
            <Button variant="secondary" size="sm" startIcon={<PersonAddAltOutlined sx={{ fontSize: 16 }} />} onClick={() => actions.linkManually(c)}>
              Link manually
            </Button>
          </span>
        ),
      },
    ];
  }

  // linked
  return [
    account,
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
      header: '',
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
