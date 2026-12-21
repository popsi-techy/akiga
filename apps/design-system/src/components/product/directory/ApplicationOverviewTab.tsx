'use client';

import * as React from 'react';
import AccountBalance from '@mui/icons-material/AccountBalance';
import Layers from '@mui/icons-material/Layers';
import ReportProblem from '@mui/icons-material/ReportProblem';
import ChangeCircle from '@mui/icons-material/ChangeCircle';
import Groups from '@mui/icons-material/Groups';
import VerifiedUser from '@mui/icons-material/VerifiedUser';
import History from '@mui/icons-material/History';
import ArrowForwardOutlined from '@mui/icons-material/ArrowForwardOutlined';
import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import PeopleOutlined from '@mui/icons-material/PeopleOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import ChevronRightOutlined from '@mui/icons-material/ChevronRightOutlined';
import SyncOutlined from '@mui/icons-material/SyncOutlined';
import SyncProblemOutlined from '@mui/icons-material/SyncProblemOutlined';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import PersonRemoveOutlined from '@mui/icons-material/PersonRemoveOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined';
import Link from 'next/link';
import Info from '@mui/icons-material/Info';
import WorkspacePremium from '@mui/icons-material/WorkspacePremium';
import Widgets from '@mui/icons-material/Widgets';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import {
  AppIcon,
  Avatar,
  Button,
  Card,
  DonutChart,
  EmptyState,
  IconTile,
  InfoBanner,
  InfoRow,
  InfoRowGroup,
  Modal,
  OverflowChips,
  StatusChip,
  Tooltip,
  type DonutSegment,
  CopyValue,
  CardLink,
} from '@ds/components';
import { formatDateTime } from '../sod/labels';
import { infoIcon } from './infoIcons';
import { IDENTITY_STATUS } from './identityStatus';
import { RowLink, RowValue } from './RowLink';
import { listAuthorizations } from '@/data/provisioning-auth';
import { EVENT_KINDS, SCIM_EVENT_KINDS, eventStatus, listConnectionEvents } from '@/data/connection-events';
import { applicationIsScimProvisioned } from '@/data/scim-inbound';
import { objectTypeStats, reconciliationSummary, type ObjectTypeId } from '@/data/reconciliation';
import { countOpenOobChanges, supportsOutOfBand } from '@/data/out-of-band';
import { applicationInsights, type ApplicationInsights } from '@/data/application-insights';
import { formatDate } from '@/lib/datetime';
import { describeSchedule, getSyncSchedule, nextRun } from '@/data/sync-schedule';
import { listBaselines } from '@/data/baselines';
import { getAppApprovalPolicy } from '@/data/app-approval-policy';
import { SyncTypeChip } from './SyncTypeChip';
import { getApprovalPolicy } from '@/data/approval-policies';
import {
  applicationAccountable,
  applicationAccountHolders,
  applicationDisplayId,
  applicationEntitlementUsage,
  applicationForBasics,
  applicationRowById,
  resolvePeople,
  type AccountableParty,
  type AppAccountRow,
  type EntitlementRow,
} from '@/data/directory';

interface CatalogApp {
  id: string;
  name: string;
  ownerIds: string[];
}

/** One unresolved thing, and the tab that resolves it. */
interface Gap {
  id: string;
  text: string;
  /** `danger` for a governance hole or a failure, `warning` for unfinished setup. */
  tone: 'danger' | 'warning';
  tab: string;
  cta: string;
  /** A destination outside this application's tabs (SoD resolution, certifications). */
  href?: string;
}

/** The resource rows' icons — from the shared row vocabulary. */
const RESOURCE_ICON: Record<ObjectTypeId, React.ReactNode> = {
  applications: infoIcon.application,
  accounts: infoIcon.account,
  entitlements: infoIcon.entitlement,
  groups: infoIcon.group,
  memberships: infoIcon.membership,
  licenses: infoIcon.license,
};

/** Resources shown on the card before it says "+N more". */
const RESOURCE_ROWS = 5;
/** Attention items the card shows; the rest open in the modal from the header arrow. */
const ATTENTION_ROWS = 4;

/**
 * Application overview — can this application govern access, and if not, what next.
 *
 * Two equal columns, two rows. A card matches its neighbour so the page does not
 * lean; it does not then stretch to fill the frame, which is what turned a
 * two-line fact into a hollow panel.
 *
 * A fact earns a row only if it changes a decision on this page. Authorization
 * does not — the identity band already carries Authorized, and a hole lands in
 * Needs attention. The entitlement count on a baseline does not — the name is
 * the decision; the size lives on Baseline Access.
 *
 * Risk stays off this tab — the identity band already carries the chip.
 */
export function ApplicationOverviewTab({
  app,
  accounts,
  entitlements,
  onEditDetails,
  onConfigure,
}: {
  app: CatalogApp;
  accounts: AppAccountRow[];
  entitlements: EntitlementRow[];
  /** Opens Basic Details, where the use cases are set. */
  onEditDetails?: () => void;
  /** Set while the application is not configured yet: a banner on top leads to Configure. */
  onConfigure?: () => void;
}) {
  /*
    The seed profile only knows cataloged ids. An onboarded application is not
    in that map, so `appProfileFor` answered with no connector. The Directory row
    already carries the type the instance was onboarded from, same source as
    the list and the header avatar. A row with no type is a custom app.
  */
  const row = applicationRowById(app.id);
  const appType = row?.appType || 'Custom app';
  const discoverySource = row?.discoverySource ?? 'Direct';
  const provisions = row?.externalProvisioning === 'enabled';

  /*
    Authorization, events, sync and baselines are all localStorage-backed, so they can
    only be read after mount — during render the server would answer with the seed and
    the client with the store. The figures above do not wait on this; the attention
    block does, because a list of problems that starts empty and fills in a frame later
    reads as "all clear" for exactly long enough to be believed.
  */
  const [live, setLive] = React.useState<{
    hasAuth: boolean;
    connected: boolean;
    /** The Configure tab's connections: how many have at least one API call, out of the catalog. */
    connections: { configured: number; total: number };
    events: { total: number; needingSetup: string[] };
    lastSync: { at: string; ok: boolean; trigger: 'manual' | 'auto' } | null;
    applications: number | null;
    baseline: { name: string } | null;
    owners: AccountableParty[];
    /** Individual owners who are no longer active — they own on paper only. */
    inactiveOwners: { name: string; status: string }[];
    approvalPolicy: { name: string } | null;
    useCases: { id: string; name: string }[];
    /** One row per resource the connector reconciles — never a fixed pair. */
    resources: { id: ObjectTypeId; label: string; total: number; failed: boolean }[];
    insights: ApplicationInsights | null;
    /** From the sync schedule; null when scheduled sync is off or never set. */
    nextSync: { at: string; label: string } | null;
    /** Changes made directly in the application, waiting for a decision. */
    outOfBandOpen: number;
  } | null>(null);

  React.useEffect(() => {
    const auths = listAuthorizations(app.id);
    const events = listConnectionEvents(app.id);
    const summary = reconciliationSummary(app.id);
    const baselines = listBaselines(app.id);
    const primary = baselines.find((b) => b.isDefault) ?? baselines[0] ?? null;
    const policyId = getAppApprovalPolicy(app.id);
    const policy = policyId ? getApprovalPolicy(policyId) : null;
    const basics = applicationForBasics(app.id);
    const useCases = [
      basics?.enableProvisioning && { id: 'provisioning', name: 'Lifecycle Provisioning' },
      basics?.identitySource && { id: 'identity', name: 'Identity Source' },
      basics?.requestable && { id: 'requests', name: 'Access Requests' },
    ].filter((c): c is { id: string; name: string } => Boolean(c));
    setLive({
      hasAuth: auths.length > 0,
      connections: {
        configured: new Set(events.map((e) => e.kind)).size,
        total: (applicationIsScimProvisioned(app.id) ? SCIM_EVENT_KINDS : EVENT_KINDS).length,
      },
      connected: auths.some((a) => a.authorized),
      events: {
        total: events.length,
        needingSetup: events.filter((e) => eventStatus(e) === 'partial').map((e) => e.name.trim() || 'An API call'),
      },
      lastSync: summary.lastSync ? { at: summary.lastSync.at, ok: summary.lastSync.outcome === 'success', trigger: summary.lastSync.trigger } : null,
      // Present only on an IAM or a vault — see `reconcilesApplications`.
      applications: summary.applications ? summary.applications.total : null,
      baseline: primary ? { name: primary.name } : null,
      /*
        Individuals and Governance Teams together. Asking only for individuals said
        "Nobody owns this application" about one a team had just taken on.
      */
      owners: applicationAccountable(app.id),
      inactiveOwners: (() => {
        const people = applicationAccountable(app.id).filter((p) => p.kind === 'person');
        return resolvePeople(people.map((p) => p.id))
          .filter((p) => p.status !== 'active')
          .map((p) => ({ name: p.name, status: IDENTITY_STATUS[p.status].label.toLowerCase() }));
      })(),
      approvalPolicy: policy ? { name: policy.policyName } : null,
      useCases,
      resources: objectTypeStats(app.id).map((s) => ({
        id: s.type.id,
        label: s.type.label,
        total: s.total,
        failed: s.lastRun?.outcome === 'failed',
      })),
      insights: applicationInsights(app.id),
      nextSync: (() => {
        const sched = getSyncSchedule(app.id);
        return sched?.enabled ? { at: nextRun(sched).toISOString(), label: describeSchedule(sched) } : null;
      })(),
      outOfBandOpen: supportsOutOfBand(app.id) ? countOpenOobChanges(app.id) : 0,
    });
  }, [app.id]);

  const href = (tab: string) => `/iga/directory/applications/${app.id}?tab=${tab}`;
  const [attentionOpen, setAttentionOpen] = React.useState(false);
  const useCasesValue = !live ? (
    <Pending />
  ) : live.useCases.length ? (
    <OverflowChips items={live.useCases} max={2} />
  ) : (
    <RowValue>
      <span className="truncate text-text-tertiary">Not Selected</span>
      {onEditDetails && <RowLink onClick={onEditDetails}>Edit</RowLink>}
    </RowValue>
  );
  // Out of the catalog, so a partly wired connector reads as partly wired.
  const connectionsValue = !live ? (
    <Pending />
  ) : live.connections.configured ? (
    <span className="truncate tabular-nums">
      {live.connections.configured} of {live.connections.total} configured
    </span>
  ) : (
    <span className="truncate text-text-tertiary">None configured</span>
  );
  /** Reconciliation, with one of its inventory drawers already open. */
  const view = (v: string) => `/iga/directory/applications/${app.id}?view=${v}`;

  /*
    Only gaps the reader can actually close from here.

    Review ownership is not on this card: nothing here assigns a `reviewed-by`
    person (that lives on a certification campaign), so a row or a gap that
    cannot be closed would be a dead end.

    The rule for adding to this list: name the tab that closes it, and check something on
    that tab writes the value this gap reads.
  */
  const gaps: Gap[] = React.useMemo(() => {
    if (!live) return [];
    const out: Gap[] = [];
    /*
      Connector gaps only when there is a connector to fix. With provisioning off there is
      no Configure tab, so an item pointing at it would be a dead end — and "not
      authorized" is not a defect in an application IGA only reads.
    */
    if (provisions && !live.hasAuth) {
      out.push({ id: 'auth', text: 'The connector has no authorization', tone: 'warning', tab: 'provisioning', cta: 'Configure' });
    } else if (provisions && !live.connected) {
      out.push({ id: 'auth', text: 'The connector is not connected', tone: 'warning', tab: 'provisioning', cta: 'Configure' });
    }
    if (provisions && live.events.total === 0) {
      out.push({ id: 'events', text: 'No connection events are configured', tone: 'warning', tab: 'provisioning', cta: 'Add Events' });
    } else if (provisions && live.events.needingSetup.length > 0) {
      // Name the call when there is one: "1 connection event needs setup" sent the reader
      // to Configure to find out which.
      const names = live.events.needingSetup;
      out.push({
        id: 'events',
        text: names.length === 1 ? `${names[0]} needs setup` : `${names.length} connection events need setup`,
        tone: 'warning',
        tab: 'provisioning',
        cta: 'Finish Setup',
      });
    }
    // Sync findings only with a connector: with provisioning off nothing syncs, and the
    // inventory lives under Application Resources instead of Reconciliation.
    const inventoryTab = provisions ? 'reconciliation' : 'resources';
    if (!provisions) {
      // No sync to report on.
    } else if (!live.lastSync) {
      out.push({ id: 'sync', text: 'This application has never been reconciled', tone: 'warning', tab: 'reconciliation', cta: 'Reconciliation' });
    } else {
      // Per resource: "the last sync failed" hid which collection is stale when an
      // application reconciles several.
      const failed = live.resources.filter((r) => r.failed);
      for (const r of failed) {
        out.push({ id: `sync-${r.id}`, text: `The last ${r.label.toLowerCase()} sync failed`, tone: 'danger', tab: 'reconciliation', cta: 'See Why' });
      }
      if (failed.length === 0 && !live.lastSync.ok) {
        out.push({ id: 'sync', text: 'The last sync failed', tone: 'danger', tab: 'reconciliation', cta: 'See Why' });
      }
      if (live.outOfBandOpen > 0) {
        const k = live.outOfBandOpen;
        out.push({
          id: 'out-of-band',
          text: `${k} ${k === 1 ? 'change was' : 'changes were'} made outside IGA`,
          tone: 'warning',
          tab: 'reconciliation',
          href: `/iga/provisioning-tasks?tab=out-of-band&application=${app.id}`,
          cta: 'Review',
        });
      }
    }
    const ins = live.insights;
    if (ins) {
      const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
      if (ins.leaverAccounts.count > 0) {
        out.push({ id: 'leavers', text: `${n(ins.leaverAccounts.count, 'inactive identity still has', 'inactive identities still have')} an active account`, tone: 'danger', tab: 'accounts', cta: 'Review' });
      }
      if (ins.orphanAccounts > 0) {
        out.push({ id: 'orphans', text: `${n(ins.orphanAccounts, 'account has', 'accounts have')} no owning identity`, tone: 'danger', tab: inventoryTab, cta: 'Correlate' });
      }
      if (ins.sod.violations > 0) {
        out.push({ id: 'sod', text: `${n(ins.sod.violations, 'person holds', 'people hold')} ${ins.sod.rule}`, tone: 'danger', tab: '', href: '/iga/reviewer/sod-resolution-v3', cta: 'Resolve' });
      }
      if (ins.dormancy.dormant > 0) {
        out.push({ id: 'dormant', text: `${n(ins.dormancy.dormant, 'account has', 'accounts have')} not signed in for 90+ days`, tone: 'warning', tab: 'accounts', cta: 'Review' });
      }
      if (ins.licenses && ins.licenses.wasted > 0) {
        out.push({ id: 'licenses', text: `${n(ins.licenses.wasted, 'assigned license is', 'assigned licenses are')} not used`, tone: 'warning', tab: '', href: `/iga/license-governance/${app.id}?tab=reclaim`, cta: 'Reclaim' });
      }
      if (ins.discovered && ins.discovered.notOnboarded > 0) {
        out.push({ id: 'discovered', text: `${n(ins.discovered.notOnboarded, 'discovered application is', 'discovered applications are')} not onboarded`, tone: 'warning', tab: inventoryTab, cta: 'Review' });
      }
      const dueIn = ins.review ? Math.ceil((Date.parse(ins.review.nextDueAt) - Date.now()) / 86_400_000) : Infinity;
      if (dueIn <= 30) {
        out.push({
          id: 'review',
          text: dueIn < 0 ? `The access review is ${-dueIn} days overdue` : `The access review is due in ${dueIn} days`,
          tone: dueIn < 0 ? 'danger' : 'warning',
          tab: '',
          href: '/iga/certifications',
          cta: 'Open',
        });
      }
    }
    /*
      Ownership is the one gap that is a real governance hole rather than unfinished
      wiring: with nobody accountable, an access request has no one to answer it. A
      Governance Team counts — a body answering for an application is real accountability,
      so this fires only when neither half has anyone in it.
    */
    if (live.owners.length === 0) {
      out.push({ id: 'owners', text: 'Nobody owns this application', tone: 'danger', tab: 'owners', cta: 'Add an Owner' });
    }
    // An owner who has left still owns on paper: requests route to them and nobody answers.
    for (const o of live.inactiveOwners) {
      out.push({ id: `owner-${o.name}`, text: `Owner ${o.name} is ${o.status}`, tone: 'danger', tab: 'owners', cta: 'Review' });
    }
    if (!live.baseline) {
      out.push({ id: 'baseline', text: 'No default baseline is set', tone: 'warning', tab: 'baseline', cta: 'Set Baseline' });
    }
    if (!live.approvalPolicy) {
      out.push({ id: 'policy', text: 'No approval policy is assigned', tone: 'warning', tab: 'policies', cta: 'Assign Policy' });
    }
    // The worst first: a governance hole outranks unfinished setup.
    return [...out.filter((g) => g.tone === 'danger'), ...out.filter((g) => g.tone === 'warning')];
  }, [live, provisions]);

  // Recomputed with `live`, which is when the client-side account store has been read.
  const holders = React.useMemo(() => applicationAccountHolders(app.id), [app.id, live]);
  const usage = React.useMemo(() => applicationEntitlementUsage(app.id), [app.id, live]);


  const ins = live?.insights ?? null;

  const connectionCard = (
    <Card
      title="Reconciliation"
      icon={<ChangeCircle />}
      padding="none"
      className="h-full"
      // A summary, not a list — the arrow (ADR-0031).
      action={<CardLink href={href('reconciliation')} label="Open Reconciliation" />}
    >
      <InfoRowGroup density="comfortable">
        {/* With insights, these set-once facts live on the Details card. */}
        {!ins && (
          <>
            <InfoRow icon={infoIcon.id} label="App ID" valueWrap value={<CopyUuid id={applicationDisplayId(app.id)} />} />
            <InfoRow icon={infoIcon.type} label="Application Type" valueWrap value={<AppTypeValue appType={appType} />} />
            <InfoRow
              icon={infoIcon.discovery}
              label="Discovered Via"
              valueWrap
              value={<StatusChip intent="info" label={discoverySource} dot={false} />}
            />
            <InfoRow icon={infoIcon.sync} label="Use Cases" value={useCasesValue} valueWrap />
            <InfoRow icon={infoIcon.link} label="Connections" value={connectionsValue} valueWrap />
          </>
        )}
        <InfoRow
          icon={infoIcon.updated}
          label="Last Sync"
          value={
            !live ? (
              <Pending />
            ) : !live.lastSync ? (
              <span className="text-text-tertiary">Never</span>
            ) : (
              <RowValue>
                <span className="inline-flex min-w-0 items-center gap-2">
                  <span className="truncate">{formatDateTime(live.lastSync.at)}</span>
                  {/* Date, how it started, how it went — as the Reconciliation band reads it. */}
                  <SyncTypeChip trigger={live.lastSync.trigger} />
                  <SyncStatus failed={live.resources.filter((r) => r.failed).length} lastOk={live.lastSync.ok} />
                </span>
                <RowArrow href={href('reconciliation')} label="Open Sync History" />
              </RowValue>
            )
          }
          valueWrap
        />
        {ins && (
          <>
            <InfoRow
              icon={infoIcon.started}
              label="Next Sync"
              valueWrap
              value={
                live?.nextSync ? (
                  <span className="truncate">
                    {formatDateTime(live.nextSync.at)}{' '}
                    <span className="text-text-secondary">· {live.nextSync.label}</span>
                  </span>
                ) : (
                  <RowValue>
                    <span className="truncate text-text-tertiary">Not Scheduled</span>
                    <RowLink href={href('reconciliation')}>Set Schedule</RowLink>
                  </RowValue>
                )
              }
            />
          </>
        )}
      </InfoRowGroup>
    </Card>
  );

  const governanceCard = (
    <Card title="Governance" icon={<AccountBalance />} padding="none" className="h-full">
      <InfoRowGroup density="comfortable">
        <InfoRow
          icon={infoIcon.owner}
          label="Owners"
          value={
            !live ? (
              <Pending />
            ) : live.owners.length ? (
              <OverflowChips items={live.owners} max={1} renderItem={(o) => <OwnerMark party={o} />} />
            ) : (
              <RowValue>
                <span className="truncate text-text-tertiary">No Owners</span>
                <RowLink href={href('owners')}>Add Owners</RowLink>
              </RowValue>
            )
          }
          valueWrap
        />
        {ins && (
          <>
            <InfoRow
              icon={infoIcon.orphanAccount}
              label="Orphan Accounts"
              valueWrap
              value={
                <RowValue>
                  <span className="truncate">
                    {ins.orphanAccounts} <span className="text-text-secondary">of {ins.accounts} accounts</span>
                  </span>
                  {ins.orphanAccounts > 0 && <RowLink href={href('reconciliation')}>Correlate</RowLink>}
                </RowValue>
              }
            />
            <InfoRow
              icon={infoIcon.risk}
              label="SoD Policy Violations"
              valueWrap
              value={
                <RowValue>
                  <span className="truncate">
                    {ins.sod.violations} <span className="text-text-secondary">open</span>
                  </span>
                  {ins.sod.violations > 0 && <RowLink href="/iga/reviewer/sod-resolution-v3">Resolve</RowLink>}
                </RowValue>
              }
            />
          </>
        )}
        <InfoRow
          icon={infoIcon.baseline}
          label="Default Baseline"
          value={
            !live ? (
              <Pending />
            ) : live.baseline ? (
              <RowValue>
                <span className="truncate">{live.baseline.name}</span>
                <RowArrow href={href('baseline')} label="Open Baseline Access" />
              </RowValue>
            ) : (
              <RowValue>
                <span className="truncate text-text-tertiary">Not Set</span>
                <RowLink href={href('baseline')}>Set Baseline</RowLink>
              </RowValue>
            )
          }
          valueWrap
        />
        <InfoRow
          icon={infoIcon.policy}
          label="Approval Policy"
          value={
            !live ? (
              <Pending />
            ) : live.approvalPolicy ? (
              <RowValue>
                <span className="truncate">{live.approvalPolicy.name}</span>
                <RowArrow href={href('policies')} label="Open the Approval Policy" />
              </RowValue>
            ) : (
              <RowValue>
                <span className="truncate text-text-tertiary">Not Assigned</span>
                <RowLink href={href('policies')}>Assign Policy</RowLink>
              </RowValue>
            )
          }
          valueWrap
        />
        {ins?.review && (
          <InfoRow
            icon={infoIcon.cadence}
            label="Access Review"
            valueWrap
            value={
              <RowValue>
                <span className="truncate">
                  {ins.review!.cadence} · next due {formatDate(ins.review!.nextDueAt)}
                </span>
                <RowArrow href="/iga/certifications" label="Open Access Reviews" />
              </RowValue>
            }
          />
        )}
      </InfoRowGroup>
    </Card>
  );

  const attentionCard = (
    <Card
      title={gaps.length > 0 ? `Needs Attention (${gaps.length})` : 'Needs Attention'}
      icon={<ReportProblem />}
      padding="none"
      className="h-full"
      action={
        gaps.length > ATTENTION_ROWS ? (
          <CardButton label={`View all ${gaps.length} items`} onClick={() => setAttentionOpen(true)} />
        ) : undefined
      }
    >
      {live && (gaps.length > 0 ? <NeedsAttention gaps={gaps} appId={app.id} /> : <AllClear />)}
      <NeedsAttentionModal
        open={attentionOpen}
        gaps={gaps}
        appId={app.id}
        appName={app.name}
        onClose={() => setAttentionOpen(false)}
      />
    </Card>
  );

  /*
    One row per resource the connector reconciles, from the same stats the Reconciliation
    tab shows — so a connector with ten resources reads like one with two, and the two pages
    can never disagree. Past five rows it says how many more rather than growing the card.
  */
  const resourceRows = live?.resources ?? [];
  const resourcesCard = (
    <Card
      title={`Application Resources (${resourceRows.length})`}
      icon={<Layers />}
      padding="none"
      className="h-full"
      // A list, so it reads Show All (n) and opens the resources themselves (ADR-0031).
      action={<CardLink href={href('resources')} label="Application Resources" count={resourceRows.length} />}
    >
      <InfoRowGroup density="comfortable">
        {resourceRows.slice(0, RESOURCE_ROWS).map((r) => (
          <InfoRow
            key={r.id}
            icon={RESOURCE_ICON[r.id]}
            label={r.label}
            valueWrap
            value={
              <RowValue>
                <span className="tabular-nums">{r.total.toLocaleString()}</span>
                <RowArrow
                  href={
                    r.id === 'accounts'
                      ? view('accounts')
                      : r.id === 'entitlements'
                        ? view('entitlements')
                        : href(provisions ? 'reconciliation' : 'resources')
                  }
                  label={`View all ${r.label.toLowerCase()}`}
                />
              </RowValue>
            }
          />
        ))}
      </InfoRowGroup>
    </Card>
  );

  const breakdowns = live && (
    <>
      <Card title="Account Classification" icon={<Groups />} className="h-full">
        {/* The application's accounts by whether a workforce user identity owns them. Only
            the workforce holds app accounts (external identities never do), so the split
            that matters is owned versus orphan. */}
        <BreakdownDonut
          noun="accounts"
          emptyIcon={<PeopleOutlined />}
          empty="This application has no accounts yet."
          segments={[
            { label: 'Linked to a User Identity', value: holders.workforce, color: 'var(--ds-color-chart-series1)' },
            { label: 'Orphan', value: holders.orphan, color: 'var(--ds-color-status-warning-mark)' },
          ]}
        />
      </Card>
      <Card title="Entitlement Usage" icon={<VerifiedUser />} className="h-full">
        <BreakdownDonut
          noun="entitlements"
          emptyIcon={<ShieldOutlined />}
          empty="This application has no entitlements yet."
          segments={[
            { label: 'Assigned', value: usage.inUse, color: 'var(--ds-color-chart-series1)' },
            // Grey: an entitlement nobody holds is an absence, not a state with a verdict.
            { label: 'Unassigned', value: usage.unused, color: 'var(--ds-color-status-neutral-mark)' },
          ]}
        />
      </Card>
    </>
  );

  /*
    With provisioning off there is no connector and no Reconciliation tab (owner's call,
    2026-10-26), so the Reconciliation card goes and the cards around it close the gap.
  */
  if (!ins) {
    return (
      <div className="ds-scroll flex h-full min-h-0 flex-col gap-5 overflow-y-auto">
        <div className="grid items-stretch gap-5 lg:grid-cols-2">
          {provisions ? connectionCard : resourcesCard}
          {governanceCard}
        </div>
        <div className="grid items-stretch gap-5 lg:grid-cols-2">
          {attentionCard}
          {provisions && resourcesCard}
        </div>
        {breakdowns && <div className="grid items-stretch gap-5 lg:grid-cols-2">{breakdowns}</div>}
      </div>
    );
  }

  const detailsCard = (
    <Card title="Details" icon={<Info />} padding="none" className="h-full">
      <InfoRowGroup density="comfortable">
        <InfoRow icon={infoIcon.id} label="App ID" valueWrap value={<CopyUuid id={applicationDisplayId(app.id)} />} />
        <InfoRow icon={infoIcon.type} label="Application Type" valueWrap value={<AppTypeValue appType={appType} />} />
        <InfoRow
          icon={infoIcon.discovery}
          label="Discovered Via"
          valueWrap
          value={<StatusChip intent="info" label={discoverySource} dot={false} />}
        />
        <InfoRow icon={infoIcon.sync} label="Use Cases" value={useCasesValue} valueWrap />
        {provisions && (
          <InfoRow icon={infoIcon.link} label="Connections" value={connectionsValue} valueWrap />
        )}
      </InfoRowGroup>
    </Card>
  );

  return (
    <div className="ds-scroll flex h-full min-h-0 flex-col gap-5 overflow-y-auto">
      {/* Until the connector works, nothing below can fill in — say so first, with the way out. */}
      {onConfigure ? (
        <InfoBanner
          tone="warning"
          title="Application Not Configured"
          description={`IGA cannot reach ${app.name} until an authorization and an API call are set up. Accounts, entitlements and access requests depend on it.`}
          action={
            <Button size="sm" startIcon={<SettingsOutlined sx={{ fontSize: 16 }} />} onClick={onConfigure}>
              Configure Application
            </Button>
          }
        />
      ) : null}
      <div className="grid items-stretch gap-5 lg:grid-cols-2">
        {detailsCard}
        {governanceCard}
      </div>

      <div className="grid items-stretch gap-5 lg:grid-cols-2">
        {provisions ? connectionCard : attentionCard}
        {resourcesCard}
      </div>

      <div className="grid items-stretch gap-5 lg:grid-cols-2">
        {provisions && attentionCard}
        <Card
          title="Recent Activity"
          icon={<History />}
          padding="none"
          className={provisions ? 'h-full' : 'h-full lg:col-span-2'}
          action={<CardLink href="/iga/audit" label="Audit Log" count={ins.activity.length} />}
        >
          <RecentActivity items={ins.activity} />
        </Card>
      </div>

      <div className="grid items-stretch gap-5 lg:grid-cols-2">{breakdowns}</div>

      {(ins.licenses || ins.discovered) && (
        <div className="grid items-stretch gap-5 lg:grid-cols-2">
          {ins.licenses && (
            <Card title="License Usage" icon={<WorkspacePremium />} className="h-full">
              <BreakdownDonut
                noun="seats"
                emptyIcon={<WorkspacePremiumOutlined />}
                empty="No license seats are assigned."
                segments={[
                  { label: 'In Use', value: ins.licenses.inUse, color: 'var(--ds-color-chart-series1)' },
                  { label: 'Pending Reclaim', value: ins.licenses.wasted, color: 'var(--ds-color-status-neutral-mark)' },
                ]}
              />
            </Card>
          )}
          {ins.discovered && (
            <Card title="Discovered Applications" icon={<Widgets />} className="h-full">
              <BreakdownDonut
                noun="applications"
                emptyIcon={<AppsOutlined />}
                empty="No applications discovered yet."
                segments={[
                  { label: 'Onboarded', value: ins.discovered.onboarded, color: 'var(--ds-color-chart-series1)' },
                  { label: 'Not Onboarded', value: ins.discovered.notOnboarded, color: 'var(--ds-color-status-neutral-mark)' },
                ]}
              />
            </Card>
          )}
        </div>
      )}

    </div>
  );
}

/**
 * The sync's outcome beside its time. When several resources are reconciled, one failing
 * makes the run a partial failure — the count says how many, and Reconciliation says which.
 */
function SyncStatus({ failed, lastOk }: { failed: number; lastOk: boolean }) {
  if (failed > 0) return <StatusChip intent="danger" label={`${failed} failed`} />;
  return lastOk ? <StatusChip intent="success" label="Success" /> : <StatusChip intent="danger" label="Failed" />;
}

function AppTypeValue({ appType }: { appType: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <AppIcon app={appType} size={20} />
      {appType}
    </span>
  );
}

/**
 * A row's way to the page behind its value — the same arrow as a card header's, smaller.
 * Navigation only: a row that does something specific ("Assign policy", "Correlate")
 * keeps its verb as a text link.
 */
function RowArrow({ href, label }: { href: string; label: string }) {
  return (
    <Tooltip title={label}>
      <Link
        href={href}
        aria-label={label}
        className="-my-1 grid h-7 w-7 shrink-0 place-items-center rounded-md text-icon transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
      >
        <ArrowForwardOutlined sx={{ fontSize: 18 }} />
      </Link>
    </Tooltip>
  );
}

/** `CardLink`'s twin for a card whose "view all" opens in place rather than on a page. */
function CardButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Tooltip title={label}>
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        className="-my-1 grid h-7 w-7 place-items-center rounded-md text-icon transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
      >
        <ArrowForwardOutlined sx={{ fontSize: 18 }} />
      </button>
    </Tooltip>
  );
}


/** What each kind of event looks like in its tile — the glyph says what happened. */
const ACTIVITY_ICON: Record<ApplicationInsights['activity'][number]['kind'], React.ReactNode> = {
  sync: <SyncOutlined />,
  'sync-failed': <SyncProblemOutlined />,
  grant: <PersonAddAltOutlined />,
  revoke: <PersonRemoveOutlined />,
  config: <TuneOutlined />,
  review: <FactCheckOutlined />,
};

/**
 * The last few things that happened to this application, newest first. Each row is a tile
 * for the kind of event, what happened over when (and who), and how it went on the right.
 */
function RecentActivity({ items }: { items: ApplicationInsights['activity'] }) {
  if (items.length === 0) {
    return (
      <EmptyState
        icon={<HistoryOutlined />}
        title="No activity yet."
        description="Syncs and access changes appear here as they happen."
      />
    );
  }
  return (
    <ul className="divide-y divide-border-subtle">
      {items.map((e) => {
        const failed = e.kind === 'sync-failed';
        return (
          <li key={e.id} className="flex items-center gap-3 px-1 py-3.5">
            <IconTile icon={ACTIVITY_ICON[e.kind]} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-body-sm-medium text-text-primary" title={e.text}>
                {e.text}
              </p>
              <p className="mt-0.5 truncate text-caption text-text-secondary">
                <time dateTime={e.at} className="tabular-nums">
                  {formatDateTime(e.at)}
                </time>
                {e.actor && <> · {e.actor}</>}
              </p>
            </div>
            <span className="shrink-0">
              <StatusChip intent={failed ? 'danger' : 'success'} label={failed ? 'Failed' : 'Success'} />
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The application id as a normal-weight value with copy-on-hover — the InfoRow register,
 * not the header's small caption. The copy affordance stays out of the way until the row
 * is hovered or the control is focused, then a tick confirms the copy.
 */
/**
 * A part-to-whole breakdown: the DS donut with the total in its centre and the legend on
 * the right. With nothing to break down it says so in a line instead of drawing an empty
 * ring, which would read as a chart that failed to load.
 */
function BreakdownDonut({
  segments,
  noun,
  empty,
  emptyIcon,
}: {
  segments: DonutSegment[];
  noun: string;
  empty: string;
  /** Outlined icon for the empty state — what would be charted here. */
  emptyIcon: React.ReactNode;
}) {
  const total = segments.reduce((n, s) => n + s.value, 0);
  if (total === 0) return <EmptyState icon={emptyIcon} title={empty} />;
  return (
    <DonutChart
      segments={segments}
      size={140}
      centerValue={total}
      centerLabel={noun}
      legendPlacement="right"
      ariaLabel={`${total} ${noun}: ${segments.map((s) => `${s.value} ${s.label}`).join(', ')}`}
    />
  );
}

/** The application id, with the product's one copy behaviour (DS CopyValue). */
function CopyUuid({ id }: { id: string }) {
  return <CopyValue value={id} label="ID" />;
}

/** The same mark the applications table uses — face, then name. */
function OwnerMark({ party }: { party: AccountableParty }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <Avatar name={party.name} size="xs" kind={party.kind === 'team' ? 'entity' : 'person'} />
      <span className="truncate text-body-sm text-text-primary" title={party.name}>
        {party.name}
      </span>
    </span>
  );
}

/**
 * Everything unresolved, and one link each to resolve it.
 *
 * It used to carry its own frame and heading, because it was the one framed thing on a
 * page of loose tiles and had to be the loudest. It is now the first card — the
 * protagonist — and keeps only the list. A second frame inside a card is a box inside
 * a box.
 *
 * The dots take their status colour; the container stays white. A card about problems is
 * not an amber card.
 */
/** Where a gap is resolved, for the row's second line. */
const GAP_AREA: Record<string, string> = {
  provisioning: 'Configure',
  reconciliation: 'Reconciliation',
  accounts: 'Accounts',
  owners: 'Owners',
  baseline: 'Baseline Access',
  approval: 'Approval Policy',
};

function gapArea(gap: Gap): string {
  if (gap.href?.includes('sod')) return 'SoD resolution';
  if (gap.href?.includes('certifications')) return 'Access reviews';
  if (gap.href?.includes('tab=out-of-band')) return 'Out-of-Band Changes';
  if (gap.href?.includes('license-governance')) return 'License Governance';
  return GAP_AREA[gap.tab] ?? 'Overview';
}

/**
 * One unresolved thing: a severity tile (icon, not a dot, so it reads at a glance), what is
 * wrong over how serious and where it is fixed, and the verb that fixes it on the right.
 */
function GapRow({ gap, appId }: { gap: Gap; appId: string }) {
  const critical = gap.tone === 'danger';
  return (
    <li className="flex items-center gap-3 px-1 py-3.5">
      <IconTile
        tone={gap.tone}
        label={critical ? 'Critical' : 'Warning'}
        icon={critical ? <ErrorOutlineOutlined /> : <WarningAmberOutlined />}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-body-sm-medium text-text-primary" title={gap.text}>
          {gap.text}
        </p>
        <p className="mt-0.5 truncate text-caption text-text-secondary">
          {gapArea(gap)}
        </p>
      </div>
      <RowLink href={gap.href ?? `/iga/directory/applications/${appId}?tab=${gap.tab}`}>
        <span className="inline-flex items-center gap-0.5">
          {gap.cta}
          <ChevronRightOutlined sx={{ fontSize: 18 }} aria-hidden />
        </span>
      </RowLink>
    </li>
  );
}

/**
 * The worst few unresolved things — the card shows four; the rest open in a modal from
 * the header, so the card keeps its height however much is wrong.
 */
function NeedsAttention({ gaps, appId }: { gaps: Gap[]; appId: string }) {
  return (
    /* No gutter of its own: `padding="none"` already keeps the Card's `px-4` so a flush
       list's dividers do not kiss the panel border (ADR-0009). */
    <ul className="divide-y divide-border-subtle">
      {gaps.slice(0, ATTENTION_ROWS).map((gap) => (
        <GapRow key={gap.id} gap={gap} appId={appId} />
      ))}
    </ul>
  );
}

/** Everything unresolved, grouped by severity, most serious first. */
function NeedsAttentionModal({
  open,
  gaps,
  appId,
  appName,
  onClose,
}: {
  open: boolean;
  gaps: Gap[];
  appId: string;
  appName: string;
  onClose: () => void;
}) {
  const groups = [
    { id: 'danger', title: 'Critical', items: gaps.filter((g) => g.tone === 'danger') },
    { id: 'warning', title: 'Warnings', items: gaps.filter((g) => g.tone === 'warning') },
  ].filter((g) => g.items.length > 0);
  return (
    <Modal
      open={open}
      onClose={onClose}
      icon={<ReportProblem sx={{ fontSize: 22 }} />}
      title={`Needs Attention (${gaps.length})`}
      subtitle={`Everything unresolved on ${appName}, most serious first.`}
      width={600}
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <>
        {groups.map((g) => (
          <section key={g.id} aria-label={g.title}>
            <h3 className="text-overline uppercase text-text-tertiary">
              {g.title} ({g.items.length})
            </h3>
            <ul className="divide-y divide-border-subtle">
              {g.items.map((gap) => (
                <GapRow key={gap.id} gap={gap} appId={appId} />
              ))}
            </ul>
          </section>
        ))}
      </>
    </Modal>
  );
}

/** No green panel — the reward for a well-set-up application is quiet. */
function AllClear() {
  return (
    <p className="py-3 text-body-sm text-text-secondary">
      <span className="font-emphasis text-text-primary">Nothing needs attention.</span> The connector is
      wired, the application resources are current, and this application is owned and governed.
    </p>
  );
}

/** A value the store has not answered for yet. Dimmed, so it does not read as "none". */
function Pending() {
  return <span className="text-text-tertiary">·</span>;
}
