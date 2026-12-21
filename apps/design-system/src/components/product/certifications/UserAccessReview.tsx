'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import CheckOutlined from '@mui/icons-material/CheckOutlined';
import ChevronRight from '@mui/icons-material/ChevronRight';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import {
  Avatar,
  Button,
  DataTable,
  Dialog,
  IdentityCell,
  InfoBanner,
  Input,
  Meter,
  StatusChip,
  Tabs,
  TextAction,
  useToast,
  type Column,
} from '@ds/components';
import { ApplicationIcon } from '@/components/product/directory/appResources';
import { RiskScoreChip } from '@/components/product/directory/RiskScoreChip';
import { getCertification, type Certification } from '@/data/certifications';
import { listUserIdentities } from '@/data/directory';
import { decideItems, reviewState } from '@/data/entitlement-owner-review';
import { PEER_CLASS, identityPeerStats, peerGroupsOf } from '@/data/peer-groups';
import { getAccess, listReviews } from '@/data/sod';
import { decisionOf, progressOf, summaryOf, unitOf, unitsOfRole, type AccessItem, type Decisions, type UserAccess } from '@/data/user-access-items';
import { managerReview, verificationOf, type DirectReport } from '@/data/user-manager-review';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { formatDateTime } from '@/lib/datetime';
import { riskTier } from '@/lib/risk';
import { countOf, listNames, pathLabel, typeLabel } from './accessReviewParts';
import { ACCESS_DECISIONS, CONDITIONAL_DECISIONS, DECISION_LABEL, DecisionChip, EMPTY_DRAFT, type DecisionDraft } from './ReviewParts';
import { ReviewLoading, ReviewNotFound, useReviewExtension } from './ReviewShell';
import { UserAccessDrawer, groupsOf, isOpen, startOf, worryOf, type AccessGroup } from './UserAccessDrawer';

type View = 'access' | 'outcome';

/** The key an item has in the peer comparison, to say how many peers hold it. */
function peerKeyOf(i: AccessItem): string | null {
  if (i.roleId) return `${i.type === 'business-role' ? 'br' : 'tr'}:${i.roleId}`;
  if (i.type === 'entitlement' && i.entitlementId) return `ent:${i.entitlementId}`;
  if (i.type === 'account' && i.applicationId) return `app:${i.applicationId}`;
  return null;
}

/** The names of what an access conflicts with in this person's open SoD violations. */
function conflictsOf(userName: string, item: AccessItem): string[] {
  const named = (id: string) => getAccess(id);
  const rules = listReviews()
    .filter((r) => r.userName === userName && r.status !== 'completed')
    .flatMap((r) => r.rules);
  const hit = (id: string) => named(id)?.name === item.name && (!item.applicationName || named(id)?.appName === item.applicationName);
  return [...new Set(rules.filter((r) => r.accessIds.some(hit)).flatMap((r) => r.accessIds.filter((id) => !hit(id)).map((id) => named(id)?.name ?? '')))].filter(Boolean);
}

/**
 * One direct report's access, by how it was granted (PDR-0015): a row per role, per account (with the
 * entitlements and licenses on it) and per license. A row opens one drawer for everything the person
 * holds, on that row's riskiest open item, and Save and Next carries on across rows. Approve Low Risk
 * clears what needs no thought first. What a decision does follows PDR-0010. The outcome is shown once
 * the review is locked.
 */
export function UserAccessReview({ campaignId, identityId }: { campaignId: string; identityId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [campaign, setCampaign] = React.useState<Certification | null | undefined>(undefined);
  const [reports, setReports] = React.useState<DirectReport[]>([]);
  const [managerId, setManagerId] = React.useState('');
  const [state, setState] = React.useState<ReturnType<typeof reviewState>>({ decisions: {} });
  const [view, setView] = React.useState<View>('access');
  const [search, setSearch] = React.useState('');
  /** The item the drawer opens on; null while it is closed. */
  const [startId, setStartId] = React.useState<string | null>(null);
  const [confirmLow, setConfirmLow] = React.useState(false);
  const { extraDays } = useReviewExtension(campaignId);

  // Store-backed: read after mount.
  React.useEffect(() => {
    const c = getCertification(campaignId);
    if (c) {
      const review = managerReview(c);
      const verified = verificationOf(c.id);
      setReports((review?.reports ?? []).filter((r) => verified[r.identity.id] === 'mine'));
      setManagerId(review?.managerId ?? '');
      setState(reviewState(c.id));
    }
    setCampaign(c);
  }, [campaignId, identityId]);

  const report = reports.find((r) => r.identity.id === identityId);
  useSetBreadcrumbs([
    { label: 'Access Certification', href: '/iga/reviewer/access-certification' },
    { label: campaign?.name ?? 'Review', href: `/iga/reviewer/access-certification/${campaignId}` },
    { label: report?.identity.name ?? 'User Identity' },
  ]);

  // How many peers hold each item, from the person's first peer group.
  const peers = React.useMemo(() => {
    const group = report ? peerGroupsOf(report.identity.id)[0] : undefined;
    return new Map(group ? identityPeerStats(report!.identity.id, group).map((st) => [st.key, st]) : []);
  }, [report]);

  if (campaign === undefined) return <ReviewLoading />;
  if (!campaign || !report) return <ReviewNotFound />;

  const { identity, access } = report;
  const { decisions } = state;
  const locked = Boolean(state.submittedAt);
  const progress = progressOf(access, decisions);
  const complete = progress.reviewed === progress.total;
  const conflict = listReviews().some((r) => r.userName === identity.name && r.status !== 'completed');
  const campaignEnd = new Date(Date.parse(campaign.createdOn) + (campaign.timeline.reviewDurationDays + extraDays) * 86400000).toISOString();
  const people = listUserIdentities()
    .filter((u) => u.kind === 'internal' && u.id !== managerId && u.id !== identity.id)
    .map((u) => ({ id: u.id, name: u.name, email: u.email }));
  const listHref = `/iga/reviewer/access-certification/${campaignId}`;
  // The next person with something left, after this one first.
  const at = reports.indexOf(report);
  const nextReport = [...reports.slice(at + 1), ...reports.slice(0, at)].find((r) => r.access.items.some(isOpen(r.access, decisions)));
  const open = isOpen(access, decisions);

  /** Why an item is worth a look: risk, use, how many peers hold it, a conflict, another way it is granted. */
  const why = (i: AccessItem): React.ReactNode => {
    const chips: React.ReactNode[] = [];
    for (const other of conflictsOf(identity.name, i)) chips.push(<StatusChip key={`sod:${other}`} intent="danger" label={`Conflicts With ${other}`} />);
    if (i.risk != null && ['high', 'critical'].includes(riskTier(i.risk))) chips.push(<RiskScoreChip key="risk" score={i.risk} />);
    if (i.inactiveDays != null)
      chips.push(
        i.inactiveDays >= 90 ? (
          <StatusChip key="use" intent="warning" label={`No Sign-In for ${countOf(i.inactiveDays, 'Day')}`} />
        ) : (
          <StatusChip key="use" intent="neutral" dot={false} label={i.inactiveDays === 0 ? 'Signed In Today' : `Signed In ${countOf(i.inactiveDays, 'Day')} Ago`} />
        ),
      );
    const peer = peers.get(peerKeyOf(i) ?? '');
    if (peer) {
      const intent = PEER_CLASS[peer.peerClass].intent;
      chips.push(
        <StatusChip key="peer" intent={intent === 'success' ? 'neutral' : intent} dot={intent !== 'success'} label={`Held by ${peer.holders} of ${countOf(peer.members, 'Peer')}`} />,
      );
    }
    const roles = i.type === 'entitlement' ? (unitOf(access, i)?.paths ?? []).filter((p) => p.kind !== 'direct' && !p.ended) : [];
    if (roles.length) chips.push(<StatusChip key="roles" intent="neutral" dot={false} label={`Also Granted by ${listNames(roles.map((p) => p.sourceName), 2)}`} />);
    return chips.length ? chips : null;
  };

  // Low risk: open, not high or critical, in use, and in no SoD conflict. It needs no thought, so it goes first.
  const lowRisk = access.items.filter(
    (i) => open(i) && worryOf(i) < 40 && (i.risk == null || !['high', 'critical'].includes(riskTier(i.risk))) && conflictsOf(identity.name, i).length === 0,
  );

  const decide = (ids: string[], d: DecisionDraft) => {
    if (!d.decision) return;
    const s = decideItems(campaign.id, ids, d.decision, d.justification.trim(), people.find((p) => p.id === d.reassignTo), d.validUntil);
    setState({ ...s });
    if (ids.length > 1) toast.success(`${ids.length} items ${DECISION_LABEL[d.decision].toLowerCase()}.`);
  };

  const groups = groupsOf(access);
  const q = search.trim().toLowerCase();
  // A group is also found by what sits on it, or what a role grants, since those have no row of their own.
  const rows = groups.filter((g) => {
    if (!q) return true;
    const granted = g.kind === 'role' && g.items[0].roleId ? unitsOfRole(access, g.items[0].roleId).map((u) => `${u.name} ${u.applicationName}`) : [];
    return [g.name, g.accountName ?? '', ...g.items.map((i) => i.name), ...granted].join(' ').toLowerCase().includes(q);
  });

  const decidable = (g: AccessGroup) => g.items.filter((i) => i.decidable);
  const doneIn = (g: AccessGroup) => decidable(g).filter((i) => !open(i)).length;

  const columns: Column<AccessGroup>[] = [
    {
      id: 'name',
      header: 'Granted Through',
      width: 300,
      sortable: true,
      value: (g) => g.name,
      // The name is the way in: it opens the drawer on this row's riskiest open item.
      render: (g) => (
        <button type="button" onClick={() => setStartId(startOf(access, decisions, g))} className="ds-row-link block w-full min-w-0 text-left">
          {g.kind === 'role' ? (
            <IdentityCell kind="entity" name={g.name} email={typeLabel(g.items[0].type)} />
          ) : (
            <span className="flex min-w-0 items-center gap-2.5">
              <ApplicationIcon id={g.applicationId} name={g.name} size={28} />
              <span className="min-w-0">
                <span className="block truncate text-body-sm-medium text-text-primary">{g.name}</span>
                <span className="block truncate text-caption text-text-secondary">{`Account ${g.accountName ?? ''}`}</span>
              </span>
            </span>
          )}
        </button>
      ),
    },
    {
      id: 'covers',
      header: 'Covers',
      width: 240,
      render: (g) => {
        if (g.kind === 'role') {
          const units = g.items[0].roleId ? unitsOfRole(access, g.items[0].roleId) : [];
          const apps = new Set(units.map((u) => u.applicationId)).size;
          return `${countOf(units.length, 'entitlement')} in ${countOf(apps, 'application')}`;
        }
        const ents = g.items.filter((i) => i.type === 'entitlement').length;
        const lics = g.items.filter((i) => i.type === 'license').length;
        return listNames(['Account', ...(ents ? [countOf(ents, 'entitlement')] : []), ...(lics ? [countOf(lics, 'license')] : [])], 3);
      },
    },
    {
      id: 'risk',
      header: 'Highest Risk',
      width: 140,
      sortable: true,
      value: (g) => Math.max(-1, ...g.items.map((i) => i.risk ?? -1)),
      render: (g) => {
        const top = Math.max(-1, ...g.items.map((i) => i.risk ?? -1));
        return top >= 0 ? <RiskScoreChip score={top} /> : '—';
      },
    },
    {
      id: 'progress',
      header: 'Progress',
      width: 200,
      value: (g) => doneIn(g) / Math.max(decidable(g).length, 1),
      render: (g) => {
        if (g.kind === 'role') return <DecisionChip decision={decisionOf(access, g.items[0], decisions)} />;
        const total = decidable(g).length;
        const done = doneIn(g);
        return done === total ? (
          <StatusChip intent="success" label="Reviewed" />
        ) : (
          <Meter size="sm" tone="brand" value={done} max={Math.max(total, 1)} label={`${done} of ${total} decided`} />
        );
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      width: 110,
      align: 'right',
      render: (g) => (
        <TextAction ariaLabel={`Review ${g.name}`} onClick={() => setStartId(startOf(access, decisions, g))}>
          {locked || decidable(g).every((i) => !open(i)) ? 'View' : 'Review'}
        </TextAction>
      ),
    },
  ];

  return (
    <div className="ds-bleed-x -my-6 flex h-[calc(100%+3rem)] flex-col bg-canvas">
      <div className="ds-gutter-x-tight flex shrink-0 flex-wrap items-center justify-between gap-4 border-b border-border py-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={identity.name} size="md" kind="person" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-h3 text-text-primary">{identity.name}</h1>
              {conflict && <StatusChip intent="danger" label="Open SoD Violation" />}
              {locked && <StatusChip intent="success" label="Locked" />}
            </div>
            <p className="mt-px truncate text-body-sm text-text-secondary">
              {[identity.email, identity.jobTitle, identity.department].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-5">
          <div className="w-[200px]">
            <Meter
              size="sm"
              tone={complete ? 'success' : 'brand'}
              value={progress.reviewed}
              max={Math.max(progress.total, 1)}
              label={`${progress.reviewed} of ${progress.total} items reviewed`}
            />
          </div>
          {complete && (
            <Button endIcon={<ChevronRight />} onClick={() => router.push(nextReport && !locked ? `${listHref}/${nextReport.identity.id}` : listHref)}>
              {nextReport && !locked ? `Next: ${nextReport.identity.name}` : 'Back to User Identities'}
            </Button>
          )}
        </div>
      </div>

      <div className="ds-gutter-x-tight flex min-h-0 flex-1 flex-col pb-4 pt-3">
        {locked && (
          <>
            <div className="mb-3 shrink-0">
              <InfoBanner tone="success" description={`Locked ${formatDateTime(state.submittedAt as string)}. The decisions can no longer be changed.`} />
            </div>
            <div className="mb-4 shrink-0">
              <Tabs
                aria-label="Access review"
                value={view}
                onChange={(v) => setView(v as View)}
                items={[
                  { value: 'access', label: 'Access', count: groups.length },
                  { value: 'outcome', label: 'Outcome' },
                ]}
              />
            </div>
          </>
        )}

        {locked && view === 'outcome' ? (
          <Outcome access={access} decisions={decisions} name={identity.name} />
        ) : (
          <>
            <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-3">
              <div className="min-w-[200px] max-w-sm flex-1">
                <Input
                  aria-label="Search Access"
                  placeholder="Search by access or application e.g. GitHub"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
                />
              </div>
              {!locked && campaign.outcome.bulkAction && lowRisk.length > 0 && (
                <Button variant="secondary" startIcon={<CheckOutlined />} onClick={() => setConfirmLow(true)}>
                  {`Approve Low Risk (${lowRisk.length})`}
                </Button>
              )}
            </div>
            <div className="min-h-0 flex-1">
              <DataTable<AccessGroup>
                key={q}
                columns={columns}
                rows={rows}
                fillHeight
                stickyLastColumn
                defaultRowsPerPage={25}
                emptyTitle={q ? 'No Matching Access' : 'Nothing to Review'}
                emptyMessage={q ? 'Nothing matches this search. Clear it to see everything.' : `${identity.name} holds no access in this review.`}
              />
            </div>
          </>
        )}
      </div>

      <Dialog
        open={confirmLow}
        onClose={() => setConfirmLow(false)}
        title={`Approve ${countOf(lowRisk.length, 'Low Risk Item')}`}
        confirmLabel="Approve"
        cancelLabel="Cancel"
        onConfirm={() => {
          decide(
            lowRisk.map((i) => i.id),
            { ...EMPTY_DRAFT, decision: 'approve' },
          );
          setConfirmLow(false);
        }}
      >
        <p className="text-body-sm text-text-secondary">
          {`${listNames(
            lowRisk.map((i) => i.name),
            4,
          )}. None is high risk, unused or in an SoD conflict. You can change any of them later.`}
        </p>
      </Dialog>

      {startId && (
        <UserAccessDrawer
          key={startId}
          access={access}
          name={identity.name}
          startId={startId}
          decisions={decisions}
          locked={locked}
          options={campaign.outcome.conditionalCertification ? CONDITIONAL_DECISIONS : ACCESS_DECISIONS}
          people={people}
          campaignEnd={campaignEnd}
          why={why}
          onDecide={decide}
          onClose={() => setStartId(null)}
        />
      )}
    </div>
  );
}

interface OutcomeRow {
  id: string;
  name: string;
  type: AccessItem['type'];
  application: string;
  /** Set when the access stays although it was rejected: what still grants it. */
  through?: string;
}

const OUTCOME_COLUMNS: Column<OutcomeRow>[] = [
  { id: 'name', header: 'Access', sortable: true, wrap: true, value: (r) => r.name, render: (r) => <IdentityCell kind="entity" name={r.name} /> },
  { id: 'type', header: 'Type', width: 160, sortable: true, value: (r) => typeLabel(r.type) },
  { id: 'application', header: 'Application', width: 200, sortable: true, value: (r) => r.application || '—' },
  {
    id: 'result',
    header: 'Result',
    width: 340,
    sortable: true,
    value: (r) => (r.through ? `Stays through ${r.through}` : 'Removed'),
    render: (r) =>
      r.through ? (
        <span className="flex min-w-0 items-center gap-2">
          <StatusChip intent="warning" label="Stays" />
          <span className="truncate text-text-secondary">{`Through ${r.through}`}</span>
        </span>
      ) : (
        <StatusChip intent="danger" label="Removed" />
      ),
  },
];

/** The decisions added up, so a rejection that another role undoes is seen before the review is locked. */
function Outcome({ access, decisions, name }: { access: UserAccess; decisions: Decisions; name: string }) {
  const s = summaryOf(access, decisions);
  // What was rejected but stays comes first: it is the one that may need another decision.
  const rows: OutcomeRow[] = [
    ...s.stays.map((r) => ({ id: r.id, name: r.name, type: r.type, application: r.applicationName ?? '', through: pathLabel(r.through) })),
    ...s.removed.map((r) => ({ id: r.id, name: r.name, type: r.type, application: r.applicationName ?? '' })),
  ];
  const left = s.pending.length;
  return (
    <>
      <p className="mb-3 shrink-0 text-body-sm text-text-primary">
        {left
          ? `${countOf(left, 'item')} left to review. This is the outcome so far.`
          : s.removed.length
            ? `${name} keeps ${countOf(s.kept + s.stays.length, 'item')} and loses ${s.removed.length}.`
            : `${name} keeps everything.`}
      </p>
      <div className="min-h-0 flex-1">
        <DataTable<OutcomeRow>
          columns={OUTCOME_COLUMNS}
          rows={rows}
          fillHeight
          defaultRowsPerPage={25}
          emptyTitle="Nothing Is Removed"
          emptyMessage={left ? 'Access you reject appears here, with what it changes.' : `${name} keeps all of this access.`}
        />
      </div>
    </>
  );
}
