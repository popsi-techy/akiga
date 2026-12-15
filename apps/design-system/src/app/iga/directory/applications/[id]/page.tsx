'use client';

import * as React from 'react';
import { ApplicationResourcesTab, type ApplicationResourceView } from '@/components/product/directory/ApplicationResourcesTab';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import EditOutlined from '@mui/icons-material/EditOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import VpnKeyOutlined from '@mui/icons-material/VpnKeyOutlined';
import HowToRegOutlined from '@mui/icons-material/HowToRegOutlined';
import { Button, Dialog, EmptyState, Menu, Tooltip, SetupChecklistDock, StatusChip, type TabItem, useToast } from '@ds/components';
import {
  applicationForBasics,
  applicationIsAuthorized,
  applicationIsIdentitySource,
  deleteApplication,
  getApplicationDetail,
} from '@/data/directory';
import {
  appBlockingSteps,
  applicationShowsConfigure,
  isAppSetupStepDone,
  requiredAppSetupCount,
} from '@/data/application-setup';
import { appProfileFor } from '@/data/seed';
import {
  applicationSetupSteps,
} from '@/components/product/directory/applicationSetupSteps';
import {
  DetailShell,
  DetailNotFound,
  DetailShellSkeleton,
  EntityAvatar,
  ApplicationOverviewTab,
  ApplicationBasicDetailsDrawer,
  EntityOwnersTab,
  ReconciliationTab,
  type ReconciliationSection,
  ProvisioningSetupTab,
  type ProvisioningSection,
  BaselineAccessTab,
} from '@/components/product/directory';
import { ApplicationApprovalPolicyTab } from '@/components/product/directory/ApplicationApprovalPolicyTab';
import { EmergencyAccessGuideButton } from '@/components/product/emergency/EmergencyAccessGuideModal';
import { importedEntitlements } from '@/data/sync-preview';
import { objectTypeStats } from '@/data/reconciliation';
import { listConnectionEvents } from '@/data/connection-events';
import { applicationAccountable } from '@/data/directory';
import { getAppApprovalPolicy } from '@/data/app-approval-policy';
import { getApprovalPolicy } from '@/data/approval-policies';
import { listAuthorizations } from '@/data/provisioning-auth';

const LIST_HREF = '/iga/directory/applications';

const PROVISIONING_SECTIONS: ProvisioningSection[] = [
  'authorization',
  'connection',
  'manage',
  'advanced',
  'outOfBand',
];

function isProvisioningSection(id: string): id is ProvisioningSection {
  return (PROVISIONING_SECTIONS as string[]).includes(id);
}

const RECONCILIATION_SECTIONS: ReconciliationSection[] = ['reconciliation', 'correlation', 'outOfBand'];

function isReconciliationSection(id: string): id is ReconciliationSection {
  return (RECONCILIATION_SECTIONS as string[]).includes(id);
}

/**
 * The strip is the parts of an application you set up.
 *
 * App Accounts and Entitlements were on it and are not any more. They are not steps — they
 * are what reconciliation pulled in, and having them here put the inventory in three places
 * at once: a count on a tab, the same totals on the Reconciliation cards, and the rows a
 * click past either. They open from those cards now, which is the one place that counts
 * them.
 */
const BASE_TABS: TabItem[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'provisioning', label: 'Configure' },
  { value: 'reconciliation', label: 'Reconciliation' },
  // What the application holds (accounts, entitlements) — beside Sync, which is how it got here.
  { value: 'resources', label: 'Application Resources' },
  { value: 'owners', label: 'Owners' },
  { value: 'baseline', label: 'Baseline Access' },
  { value: 'approval', label: 'Approval Policy' },
];

/** Which list the Application Resources tab opens on. */
type InventoryView = ApplicationResourceView;

/**
 * `?view=` from the brief clubbed inventory.
 *
 * All three of its values land on Reconciliation now — it is the section that owns the
 * inventory, and `accounts` / `entitlements` open its drawer on top rather than naming a
 * tab of their own.
 */
function tabFromQuery(tab: string | null, view: string | null, fallback: string): string {
  if (view === 'accounts' || view === 'entitlements' || view === 'resources') return 'resources';
  if (view === 'history') return 'reconciliation';
  return tab ?? fallback;
}

/** The `?view=` values that pick a list on Application Resources. */
function inventoryFromQuery(view: string | null): InventoryView | null {
  return view === 'accounts' || view === 'entitlements' || view === 'resources' ? view : null;
}

/**
 * Sections that cannot be set up until the connector is in place, and why.
 *
 * Each reason is a real dependency rather than a sequencing preference — a gate that
 * only means "do this first because I said so" trains people to look for the way round
 * it. Owners is deliberately absent: naming who answers for an application needs no
 * connector, and it is the one piece of governance worth having before anything is
 * reachable.
 */
const NEEDS_CONFIGURE: Record<string, string> = {
  reconciliation:
    'Reconciliation pulls this application’s accounts and entitlements over the connector. Until IGA can reach it, there is nothing to pull.',
  baseline:
    'A baseline is chosen from the entitlements reconciliation brings in, so the list to choose from does not exist yet.',
  approval:
    'An approval policy decides who may grant access here. Nothing can be granted until IGA can reach the application to provision it.',
};

/**
 * What a section shows before the connector exists.
 *
 * Not a disabled tab: the reader came here to find out what this section is, and a tab
 * that refuses to open answers nothing. It opens, says what it will hold, says why it
 * cannot hold it yet, and offers the one thing that changes that.
 */
function NeedsAuthorization({ onGoToAuthorization }: { onGoToAuthorization: () => void }) {
  return (
    <div className="grid min-h-0 flex-1 place-items-center">
      <EmptyState
        size="md"
        icon={<VpnKeyOutlined />}
        title="Authorize This Application First"
        description="IGA cannot bring in accounts or entitlements until it knows how to sign in."
        action={
          <Button startIcon={<VpnKeyOutlined sx={{ fontSize: 18 }} />} onClick={onGoToAuthorization}>
            Go to Authorization
          </Button>
        }
      />
    </div>
  );
}

function NeedsConfigure({ reason, onGoToConfigure }: { reason: string; onGoToConfigure: () => void }) {
  return (
    <div className="grid min-h-0 flex-1 place-items-center">
      <EmptyState
        size="md"
        icon={<SettingsOutlined />}
        title="Configure This Application First"
        description={reason}
        action={
          <Button startIcon={<SettingsOutlined sx={{ fontSize: 18 }} />} onClick={onGoToConfigure}>
            Go to Configure
          </Button>
        }
      />
    </div>
  );
}

export default function ApplicationDetailPage() {
  const id = String(useParams().id);
  const router = useRouter();
  const toast = useToast();
  const searchParams = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const requestedView = searchParams.get('view');
  const requestedSection = searchParams.get('section');
  const [tab, setTab] = React.useState('overview');
  const [basicsOpen, setBasicsOpen] = React.useState(false);
  const [checklistOpen, setChecklistOpen] = React.useState(false);
  const [configureSection, setConfigureSection] = React.useState<ProvisioningSection>('authorization');
  const [reconciliationSection, setReconciliationSection] = React.useState<ReconciliationSection>('reconciliation');
  const [inventory, setInventory] = React.useState<InventoryView>('accounts');
  const [pendingDelete, setPendingDelete] = React.useState(false);
  const [, bump] = React.useReducer((n: number) => n + 1, 0);

  /**
   * The onboarding store is `localStorage`-backed, so it is empty during SSR and full on
   * the client. Reading it while rendering made the two disagree and React threw a
   * hydration error on any application that had been onboarded — the server rendered
   * "not found" or a connected profile, the client a profile in draft.
   *
   * So it is read after mount, like every other session-memory store in this codebase,
   * and nothing renders until then. Unlike the emergency-access stores this one survives
   * a reload, which is exactly why it cannot be read during the first render.
   */
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  const detail = mounted ? getApplicationDetail(id) : null;
  const onboarded = detail?.onboarded;
  const isDraft = onboarded?.status === 'setup';

  React.useEffect(() => {
    if (mounted && onboarded?.status === 'setup') setChecklistOpen(true);
  }, [mounted, onboarded?.id, onboarded?.status]);

  /**
   * Whether the connector still has to be set up: an onboarded application that pushes
   * access, with no working authorization and API call yet. Nothing else on the page
   * works until it is, so it decides where the page opens.
   */
  const needsConfigure = Boolean(
    onboarded && applicationShowsConfigure(onboarded) && !isAppSetupStepDone('provisioning', onboarded),
  );

  React.useEffect(() => {
    if (!mounted) return;
    // From the table: Configure until the application is configured, then always
    // Overview. A link that names a tab (?tab=, ?view=) still wins.
    const fallback = needsConfigure ? 'provisioning' : 'overview';
    if (requestedTab || requestedView) {
      setTab(tabFromQuery(requestedTab, requestedView, fallback));
      setInventory(inventoryFromQuery(requestedView) ?? 'accounts');
      // `?section=` opens a section inside the tab, e.g. Out-of-Band Changes from a notification.
      if (requestedSection && isProvisioningSection(requestedSection)) setConfigureSection(requestedSection);
      if (requestedSection && isReconciliationSection(requestedSection)) setReconciliationSection(requestedSection);
      return;
    }
    setTab(fallback);
  }, [mounted, onboarded?.id, requestedTab, requestedView, requestedSection]);

  // The stores are read after mount; until then, the page's outline rather than a blank area.
  if (!mounted) return <DetailShellSkeleton />;
  if (!detail) {
    return <DetailNotFound title="Application Not Found" backHref={LIST_HREF} backLabel="Back to applications" />;
  }

  const { app, accounts, entitlements: catalogueEntitlements } = detail;
  // A committed sync counts the entitlements it brought in, but does not write catalogue
  // rows. Until someone creates one by hand, those imported rows are the catalogue.
  const entitlements =
    catalogueEntitlements.length > 0
      ? catalogueEntitlements
      : importedEntitlements(app.id).map((e) => ({
          ...e,
          applicationId: app.id,
          applicationName: app.name,
        }));
  const basicsApp = applicationForBasics(app.id);

  // Catalogued apps use the seed profile; onboarded apps use the toggle the
  // admin set in the drawer. Off means IGA will not push access to the system.
  const showsConfigure = onboarded
    ? applicationShowsConfigure(onboarded)
    : appProfileFor(app.id).externalProvisioning === 'enabled';

  /*
    Every application has the same five setup steps, so every application gets the
    checklist — including one that came from the catalog rather than the onboarding
    drawer, and one whose steps are all done.

    These used to be gated on `onboarded`, which made the guide a property of *how the
    application arrived* rather than of the work it needs. A cataloged app still has
    owners to name, a baseline to set and an approval policy to choose; it simply had
    nowhere to see that. And "all done" is worth showing, not hiding: the checklist is
    the page that answers "is this application actually governed", and a finished one
    answers yes.
  */
  const setupSubject = onboarded ?? { id: app.id, enableProvisioning: showsConfigure };
  const blocking = appBlockingSteps(setupSubject);
  const steps = applicationSetupSteps(setupSubject);
  const requiredTotal = requiredAppSetupCount(setupSubject);

  const allSections = BASE_TABS.filter((s) => {
    /*
      Configure and Reconciliation both follow the provisioning toggle (owner's call,
      2026-10-26). Off means there is no connector: nothing to configure and nothing to
      sync from, so the inventory is kept by hand under Application Resources.

      Overview stays on the strip for the whole life of the application. Hiding it
      until Configure finished inserted it as the first tab mid-flow and slid every
      other label under the reader.
    */
    if (s.value === 'provisioning' || s.value === 'reconciliation') return showsConfigure;
    return true;
  });

  const shownTab = allSections.some((t) => t.value === tab)
    ? tab
    : allSections[0]?.value ?? 'overview';

  /**
   * Whether the open section is one that needs the connector, and does not have it yet.
   *
   * Gated on `showsConfigure` as well as readiness: with provisioning off there is no
   * Configure step at all, so gating on it would lock these sections behind a condition
   * nothing on the page could ever satisfy.
   */
  const gateReason =
    onboarded && showsConfigure && !isAppSetupStepDone('provisioning', onboarded)
      ? NEEDS_CONFIGURE[shownTab]
      : undefined;

  const authorized = applicationIsAuthorized(app.id);

  /** What deleting takes with it — read only while the dialog is open. */
  const deleteImpact = (() => {
    if (!pendingDelete) return { lines: [] as string[], hasData: false };
    const plural = (n: number, one: string) => `${n.toLocaleString()} ${one}${n === 1 ? '' : 's'}`;
    const stats = objectTypeStats(app.id);
    const count = (id: string) => stats.find((st) => st.type.id === id)?.total ?? 0;
    const accountsN = count('accounts');
    const entitlementsN = count('entitlements');
    const owners = applicationAccountable(app.id).length;
    const policyId = getAppApprovalPolicy(app.id);
    const policy = policyId ? getApprovalPolicy(policyId) : null;
    const calls = listConnectionEvents(app.id).length;
    const auths = listAuthorizations(app.id).length;
    const lines: string[] = [];
    if (accountsN || entitlementsN)
      lines.push(`${plural(accountsN, 'app account')} and ${plural(entitlementsN, 'entitlement')} are removed from IGA.`);
    const unassigned = [
      owners ? plural(owners, 'owner') : '',
      policy ? `approval policy “${policy.policyName}”` : '',
      auths ? plural(auths, 'authorization') : '',
      calls ? plural(calls, 'API call') : '',
    ].filter(Boolean);
    if (unassigned.length) lines.push(`Also removed: ${unassigned.join(', ')}.`);
    if (lines.length) lines.push('Open access requests for this application are canceled.');
    return { lines, hasData: accountsN + entitlementsN > 0 || !isDraft };
  })();

  return (
    <>
      <DetailShell
        avatar={<EntityAvatar kind="application" name={app.name} appType={onboarded?.appType ?? appProfileFor(app.id).appType} size="md" />}
        title={app.name}
        description={app.description}
        /*
          Authorization is about IGA being able to reach *into* the system — it is the
          credential the connector signs in with. With provisioning off there is no
          connector, so there is nothing to authorize and nothing the reader could do about
          it: the chip reported a permanently unresolvable "Not authorized" on an
          application that was never going to push anything. It appears only where Configure
          appears, which is the screen that would change it.
        */
        chips={
          <>
            {/* The same mark as on the applications list, right after the name. */}
            {applicationIsIdentitySource(app.id) ? (
              <Tooltip title="Authoritative Identity Source">
                <span className="-ml-1 inline-flex shrink-0 text-success" aria-label="Authoritative Identity Source">
                  <HowToRegOutlined sx={{ fontSize: 20 }} aria-hidden />
                </span>
              </Tooltip>
            ) : null}
            {showsConfigure ? (
              <StatusChip
                intent={authorized ? 'success' : 'warning'}
                label={authorized ? 'Authorized' : 'Not Authorized'}
              />
            ) : null}
          </>
        }
        actions={
          <>
            <Button
              variant="secondary"
              startIcon={<EditOutlined />}
              onClick={() => setBasicsOpen(true)}
            >
              Basic Details
            </Button>
            <Menu
              items={[
                {
                  label: 'Delete',
                  icon: <DeleteOutline sx={{ fontSize: 18 }} />,
                  danger: true,
                  onClick: () => setPendingDelete(true),
                },
              ]}
            />
            {/* The donut is for a draft still being assembled — it counts down blocking
                work. On anything else the book stands alone: the guide is still there to
                open, it just has no countdown to show. */}
            <EmergencyAccessGuideButton
              expanded={checklistOpen}
              progress={
                isDraft && showsConfigure
                  ? {
                      done: requiredTotal === 0 ? 1 : requiredTotal - blocking.length,
                      total: Math.max(requiredTotal, 1),
                    }
                  : undefined
              }
              onClick={() => setChecklistOpen((open) => !open)}
            />
          </>
        }
        tabs={allSections}
        tab={shownTab}
        onTab={setTab}
        docked
        dock={
          checklistOpen ? (
            <SetupChecklistDock
              steps={steps}
              currentTab={
                basicsOpen
                  ? 'basic'
                  : shownTab === 'provisioning'
                    ? configureSection
                    : shownTab === 'reconciliation'
                      ? reconciliationSection
                      : shownTab
              }
              gateVerb="setup"
              // The guide opens on its own page, which does not exist yet — the link is inert.
              guide={{ title: 'Application Setup Guide' }}
              onClose={() => setChecklistOpen(false)}
              onGoTo={(step, sub) => {
                if (step.tab === 'basic') {
                  setBasicsOpen(true);
                  return;
                }
                setTab(step.tab);
                if (step.tab === 'provisioning') {
                  setConfigureSection(
                    // Baseline sends here when the Entitlements fetch API call is missing.
                    step.id === 'baseline'
                      ? 'connection'
                      : sub && isProvisioningSection(sub.id)
                        ? sub.id
                        : 'authorization',
                  );
                }
                if (step.tab === 'reconciliation') {
                  setReconciliationSection(
                    sub && isReconciliationSection(sub.id) ? sub.id : 'reconciliation',
                  );
                }
              }}
            />
          ) : undefined
        }
      >
        {/* A gated section shows why it is empty instead of its own machinery. */}
        {gateReason ? (
          <NeedsConfigure reason={gateReason} onGoToConfigure={() => setTab('provisioning')} />
        ) : (
          <>
          {shownTab === 'overview' && (
            <ApplicationOverviewTab
              app={app}
              accounts={accounts}
              entitlements={entitlements}
              onEditDetails={() => setBasicsOpen(true)}
              onConfigure={needsConfigure ? () => setTab('provisioning') : undefined}
            />
          )}
          {shownTab === 'reconciliation' && (
            <ReconciliationTab
              applicationId={app.id}
              applicationName={app.name}
              canSync={showsConfigure}
              section={reconciliationSection}
              onSection={setReconciliationSection}
              onOpenOutOfBandSettings={
                showsConfigure
                  ? () => {
                      setTab('provisioning');
                      setConfigureSection('outOfBand');
                    }
                  : undefined
              }
              onViewAccounts={() => {
                setInventory('accounts');
                setTab('resources');
              }}
              onViewEntitlements={() => {
                setInventory('entitlements');
                setTab('resources');
              }}
            />
          )}
          {shownTab === 'resources' &&
            (showsConfigure && !authorized ? (
              <NeedsAuthorization
                onGoToAuthorization={() => {
                  setTab('provisioning');
                  setConfigureSection('authorization');
                }}
              />
            ) : (
              <ApplicationResourcesTab
                applicationId={app.id}
                applicationName={app.name}
                appType={onboarded?.appType ?? appProfileFor(app.id).appType}
                accounts={accounts}
                entitlements={entitlements}
                provisioning={showsConfigure}
                view={inventory}
                onView={setInventory}
                onChanged={bump}
              />
            ))}
          {shownTab === 'provisioning' && (
            <ProvisioningSetupTab
              applicationId={app.id}
              applicationName={app.name}
              onChanged={bump}
              section={configureSection}
              onSection={setConfigureSection}
              onOpenBasicDetails={() => setBasicsOpen(true)}
            />
          )}
          {shownTab === 'baseline' && (
            <BaselineAccessTab
              applicationId={app.id}
              entitlements={entitlements}
              onSync={() => {
                // The strip is local state. A query push is a no-op when the address
                // already says Sync, which is how this page is usually opened.
                setTab('reconciliation');
                router.replace(`/iga/directory/applications/${id}?tab=reconciliation`);
              }}
              onAddFetch={() => {
                setTab('provisioning');
                setConfigureSection('connection');
              }}
            />
          )}
          {shownTab === 'approval' && <ApplicationApprovalPolicyTab applicationId={app.id} />}
          {shownTab === 'owners' && (
            <EntityOwnersTab
              entityType="application"
              entityId={app.id}
              seedOwnerIds={app.ownerIds}
              label="Owner"
              emptyHint="Nobody is accountable for this application. Add an owner to approve access requests and attest to its risk."
              onChanged={bump}
            />
          )}
          </>
        )}
      </DetailShell>

      {basicsApp ? (
        <ApplicationBasicDetailsDrawer
          open={basicsOpen}
          app={basicsApp}
          onClose={() => setBasicsOpen(false)}
          onSaved={() => {
            bump();
            toast.success('Basic details saved.');
          }}
        />
      ) : null}

      <Dialog
        open={pendingDelete}
        onClose={() => setPendingDelete(false)}
        title={`Delete ${app.name}?`}
        tone="danger"
        confirmLabel="Delete"
        // A draft with nothing in it keeps the plain confirm; anything holding data asks for its name.
        confirmPhrase={deleteImpact.hasData ? app.name : undefined}
        onConfirm={() => {
          const ok = deleteApplication(app.id);
          setPendingDelete(false);
          if (ok) {
            toast.success(`“${app.name}” was deleted.`);
            router.push(LIST_HREF);
          } else {
            toast.error('Could not delete this application.');
          }
        }}
      >
        {deleteImpact.lines.length > 0 ? (
          <>
            <p>This cannot be undone. Nothing is changed in {app.name} itself.</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {deleteImpact.lines.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </>
        ) : (
          <>This removes the application from the catalog. This cannot be undone.</>
        )}
      </Dialog>
    </>
  );
}
